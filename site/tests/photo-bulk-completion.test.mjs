import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {APPROVED_TRACTOR_PHOTOS,tractorPhotos,tractorPhotoAlt,photoText,resolveApprovedPhotoSource} from "../src/lib/tractor-photos.ts";
import {tractorPhotoSrcset} from "../src/lib/tractor-photo-srcset.mjs";
import {approvedMobilePhotoFormats} from "../src/lib/approved-mobile-photo-assets.mjs";
import {LOCALES} from "../src/lib/locales.ts";
import {modelStructuredData} from "../src/lib/model-seo.ts";

const proof=JSON.parse(readFileSync(new URL("../docs/photo-bulk-completion-evidence-20261130.json",import.meta.url),"utf8"));
const byId=new Map(APPROVED_TRACTOR_PHOTOS.map(photo=>[photo.fileId,photo]));
const tractor=row=>({
  tractor_id:row.tractorId,brand_name:row.brand,model_name:row.model,slug:"photo-proof",
  brand_country:null,brand_website_url:null,market:"global",variant:null,model_year:null,
  horsepower:null,engine:null,transmission:null,drivetrain:null,weight_kg:null,specifications:[],
});
const has=(row,fileId)=>tractorPhotos(tractor(row)).some(photo=>photo.fileId===fileId);
function jpegDimensions(bytes){
  assert.equal(bytes.readUInt16BE(0),0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  let offset=2;
  while(offset<bytes.length-2){
    assert.equal(bytes[offset++],0xff,"JPEG marker boundary");
    while(bytes[offset]===0xff)offset++;
    const marker=bytes[offset++];
    assert.notEqual(marker,0xda,"Dimensions must precede scan data");
    const size=bytes.readUInt16BE(offset);
    assert.ok(size>=2&&offset+size<=bytes.length,"Valid JPEG segment length");
    if(sof.has(marker))return {width:bytes.readUInt16BE(offset+5),height:bytes.readUInt16BE(offset+3)};
    offset+=size;
  }
  assert.fail("JPEG has no supported frame header");
}

test("bulk source additions retain reviewed identity, license and strict negative matches",()=>{
  assert.equal(proof.newPhotos.length,13);
  assert.equal(new Set(proof.newPhotos.map(photo=>photo.fileId)).size,13);
  for(const source of proof.newPhotos){
    const photo=byId.get(source.fileId);
    assert.ok(photo,source.fileId);
    assert.ok(has(source,source.fileId));
    assert.equal(photo.tractorId,source.tractorId);
    assert.equal(photo.depictedModel,source.depictedModel);
    assert.equal(photo.configurationExact,false);
    assert.equal(photo.resizedDerivative,true);
    assert.equal(photo.photographer,source.photographer);
    assert.equal(photo.licenseName,source.license);
    assert.ok(["CC BY 4.0","CC BY-SA 3.0","CC BY-SA 4.0"].includes(photo.licenseName));
    assert.equal(decodeURIComponent(photo.sourcePage),decodeURIComponent(source.sourcePage));
    assert.match(source.originalSha256,/^[a-f0-9]{64}$/);
    for(const wrong of [
      {...source,tractorId:"00000000-0000-0000-0000-000000000000"},
      {...source,model:"Unrelated model"},
      {...source,brand:"Unrelated brand"},
      {...source,tractorId:undefined},
    ])assert.equal(has(wrong,source.fileId),false,"No source leakage: "+source.fileId);
    for(const width of [480,960,1920])assert.ok(resolveApprovedPhotoSource(`/images/tractors/${photo.fileId}-${width}.jpg`));
  }
});

test("family additions extend explicit UUID scopes without changing the photographed identity",()=>{
  assert.equal(proof.scopes.length,19);
  assert.equal(proof.scopes.reduce((sum,group)=>sum+group.targets.length,0),40);
  for(const group of proof.scopes){
    const source=byId.get(group.fileId);
    assert.ok(source,group.fileId);
    assert.equal(source.depictedModel,group.depictedModel);
    assert.equal(source.configurationExact,false);
    for(const target of group.targets){
      const row={...target,brand:source.brand};
      assert.equal(has(row,group.fileId),true);
      assert.equal(has({...row,tractorId:"unreviewed-uuid"},group.fileId),false);
      assert.equal(has({...row,model:"Unrelated model"},group.fileId),false);
      assert.equal(has({...row,brand:"Unrelated brand"},group.fileId),false);
    }
  }
  const originalF50=tractorPhotos(tractor({brand:"TYM",model:"T3048",tractorId:"458be7b8-f6b8-4319-b264-dc6c7cc36ae7"}));
  assert.equal(originalF50.length,3,"The original three exact F50CHN photographs remain available");
});

test("157 committed JPEGs match independently recorded bytes and genuine dimensions",()=>{
  assert.equal(proof.assets.length,157);
  assert.equal(new Set(proof.assets.map(asset=>asset.path)).size,157);
  for(const asset of proof.assets){
    assert.match(asset.path,/^site\/public\/images\/tractors\/[a-z0-9-]+-(480|960|1920)\.jpg$/);
    const bytes=readFileSync(new URL("../../"+asset.path,import.meta.url));
    assert.equal(bytes.length,asset.bytes,asset.path);
    assert.equal(createHash("sha256").update(bytes).digest("hex"),asset.sha256,asset.path);
    assert.deepEqual(jpegDimensions(bytes),{width:asset.width,height:asset.height},asset.path);
    assert.equal(Number(asset.path.match(/-(\d+)\.jpg$/)[1]),asset.width,"No small image under a larger route name");
    assert.equal(byId.get(asset.fileId)?.resizedDerivative,true,"Resizing is disclosed for "+asset.fileId);
  }
  for(const photo of proof.newPhotos){
    const assets=proof.assets.filter(asset=>asset.fileId===photo.fileId).sort((a,b)=>a.width-b.width);
    assert.deepEqual(assets.map(asset=>asset.width),[480,960,1920]);
    assert.equal(new Set(assets.map(asset=>asset.sha256)).size,3,"Three real resolutions: "+photo.fileId);
    for(const asset of assets){
      assert.ok(asset.width<=photo.width&&asset.height<=photo.height,"No upscaling");
      assert.ok(Math.abs(asset.height-photo.height*asset.width/photo.width)<=1,"Preserved aspect ratio");
    }
  }
});

test("bulk coverage preserves the previous valid catalogue and resolves 51 missing records",()=>{
  const {beforeCoveredRows,addedRows,removedRows,remainingRows}=proof.coverage;
  assert.equal(beforeCoveredRows.length,191);
  assert.equal(addedRows.length,51);
  assert.equal(removedRows.length,1);
  assert.equal(remainingRows.length,254);
  assert.equal(removedRows[0].tractorId,"c2193aaa-1ec8-4479-bf1c-880b81267b17");
  for(const row of beforeCoveredRows){
    if(row.tractorId===removedRows[0].tractorId)continue;
    assert.ok(tractorPhotos(tractor(row)).length,"Preserved prior coverage: "+row.tractorId);
    for(const fileId of row.sourceFileIds)assert.ok(has(row,fileId),"Preserved prior source scope: "+fileId);
  }
  for(const row of addedRows)assert.ok(tractorPhotos(tractor(row)).length,"New coverage: "+row.tractorId);
  const followUp=JSON.parse(readFileSync(new URL("../docs/photo-family-follow-up-evidence-20261201.json",import.meta.url),"utf8"));
  const expectedFollowUp=new Map(followUp.groups.flatMap(group=>group.targets.map(target=>[target.tractorId,{...target,brand:group.brand,fileId:group.fileId}])));
  assert.equal(expectedFollowUp.size,9,"Only nine separately reviewed UUIDs can extend the historical snapshot");
  assert.ok([...expectedFollowUp.keys()].every(id=>remainingRows.some(row=>row.tractorId===id)));
  for(const row of remainingRows){
    const expected=expectedFollowUp.get(row.tractorId);
    if(!expected){assert.equal(tractorPhotos(tractor(row)).length,0,"Unverified target remains unillustrated");continue;}
    assert.equal(row.brand,expected.brand);
    assert.equal(row.model,expected.model);
    assert.deepEqual(tractorPhotos(tractor(row)).map(photo=>photo.fileId),[expected.fileId]);
  }
  const allIds=new Set([...beforeCoveredRows,...addedRows,...remainingRows].map(row=>row.tractorId));
  assert.equal(allIds.size,495);
});

test("actual pictured models appear in ten-locale accessible and structured photo captions",()=>{
  const sources=new Set([...proof.newPhotos.map(photo=>photo.fileId),...proof.scopes.map(group=>group.fileId)]);
  for(const fileId of sources){
    const photo=byId.get(fileId);
    const targets=[...proof.newPhotos.filter(row=>row.fileId===fileId),...proof.scopes.filter(group=>group.fileId===fileId).flatMap(group=>group.targets.map(row=>({...row,brand:photo.brand})))];
    for(const row of targets){
      const record=tractor(row);
      for(const locale of LOCALES){
        const label=tractorPhotoAlt(record,locale,photo);
        assert.ok(label.includes(photo.brand+" "+photo.depictedModel));
        assert.ok(label.includes(photoText(locale,"representative")));
        const primary=tractorPhotos(record)[0];
        const image=modelStructuredData(record,locale,"https://tractorvs.com/")["@graph"].find(node=>node["@type"]==="ImageObject");
        assert.ok(image);
        assert.equal(image.caption,tractorPhotoAlt(record,locale,primary));
        assert.equal(image.acquireLicensePage,primary.sourcePage);
        assert.equal(image.creator.name,primary.photographer);
        assert.equal(image.license,primary.licenseUrl);
      }
    }
  }
});

test("FORTERRA HSX photographs never silently substitute for published CL variants",()=>{
  for(const [model,tractorId] of [
    ["FORTERRA 110","c2193aaa-1ec8-4479-bf1c-880b81267b17"],
    ["FORTERRA 140","33bcf1bf-275e-4737-8a61-92599756c29f"],
  ])assert.equal(tractorPhotos(tractor({brand:"Zetor",model,tractorId})).length,0);
  const retained=byId.get("zetor-forterra-110-536b7625");
  assert.equal(retained.model,"FORTERRA 110 HSX");
  assert.equal(retained.depictedModel,"FORTERRA 110 HSX");
});

test("replacement T495 front view cannot reuse the retired rear-image URL or cached identity",()=>{
  const retired="tym-t4049-t495sh-marcelx42-2025";
  const front="tym-t495sh-front-marcelx42-2025-dsc04679";
  assert.equal(byId.has(retired),false);
  assert.match(byId.get(front).sourcePage,/DSC04679/);
  for(const width of [480,960,1920]){
    const route=`/images/tractors/${retired}-${width}.jpg`;
    assert.equal(resolveApprovedPhotoSource(route),null);
    assert.equal(existsSync(new URL("../public"+route,import.meta.url)),false);
  }
});

test("every approved thumbnail's responsive width matches its JPEG frame", () => {
  for (const photo of APPROVED_TRACTOR_PHOTOS) {
    const thumbnail = readFileSync(new URL("../public" + photo.thumbUrl, import.meta.url));
    const {width} = jpegDimensions(thumbnail);
    const expected = [photo.thumbUrl + " " + width + "w"];
    const mobile = approvedMobilePhotoFormats(photo.fileId);
    if (!photo.localOnly480) {
      if (mobile) expected.push(mobile.jpegUrl + " 720w");
      expected.push(photo.displayUrl + " 960w");
    }
    assert.equal(tractorPhotoSrcset(photo, mobile), expected.join(", "), photo.fileId);
  }
});
