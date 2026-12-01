import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {APPROVED_TRACTOR_PHOTOS,tractorPhotos,tractorPhotoAlt,photoText} from "../src/lib/tractor-photos.ts";
import {LOCALES} from "../src/lib/locales.ts";
import {modelStructuredData} from "../src/lib/model-seo.ts";
const proof=JSON.parse(readFileSync(new URL("../docs/photo-family-follow-up-evidence-20261201.json",import.meta.url),"utf8"));
const byId=new Map(APPROVED_TRACTOR_PHOTOS.map(photo=>[photo.fileId,photo]));
const record=(brand,model,id)=>({tractor_id:id,brand_name:brand,model_name:model,slug:"family-follow-up-proof",brand_country:null,brand_website_url:null,market:"global",variant:null,model_year:null,horsepower:null,engine:null,transmission:null,drivetrain:null,weight_kg:null,specifications:[]});
const has=(r,fileId)=>tractorPhotos(r).some(photo=>photo.fileId===fileId);
test("follow-up family illustrations preserve identity, existing bindings, rights, and exact UUID scoping",()=>{
  assert.equal(proof.groups.length,5);
  assert.equal(new Set(proof.groups.flatMap(g=>g.targets.map(t=>t.tractorId))).size,9);
  for(const group of proof.groups){
    const photo=byId.get(group.fileId);
    assert.ok(photo,group.fileId);
    assert.equal(photo.depictedModel,group.depictedModel);
    assert.equal(photo.configurationExact,false);
    assert.equal(photo.brand,group.brand);
    assert.equal(photo.model,group.existingBindingsToPreserve.model);
    assert.equal(photo.tractorId??null,group.existingBindingsToPreserve.tractorId??null);
    assert.equal(photo.photographer,group.sourceRights.photographer);
    assert.equal(photo.licenseName,group.sourceRights.licenseName);
    assert.equal(photo.licenseUrl,group.sourceRights.licenseUrl);
    assert.equal(decodeURIComponent(photo.sourcePage),decodeURIComponent(group.sourceRights.sourcePage));
    const expected=[...group.existingBindingsToPreserve.illustrativeOn,...group.targets];
    assert.deepEqual(photo.illustrativeOn??[],expected);
    assert.ok(has(record(group.brand,photo.model,photo.tractorId),group.fileId));
    for(const t of group.targets){
      const r=record(group.brand,t.model,t.tractorId);
      assert.deepEqual(tractorPhotos(r).map(p=>p.fileId),[group.fileId]);
      assert.equal(has({...r,tractor_id:"00000000-0000-4000-8000-000000000000"},group.fileId),false);
      assert.equal(has({...r,tractor_id:undefined},group.fileId),false);
      assert.equal(has({...r,model_name:"Wrong model"},group.fileId),false);
      assert.equal(has({...r,brand_name:"Wrong brand"},group.fileId),false);
      for(const locale of LOCALES){
        const caption=tractorPhotoAlt(r,locale,photo);
        assert.ok(caption.includes(photo.brand+" "+photo.depictedModel));
        assert.ok(caption.includes(photoText(locale,"representative")));
        const image=modelStructuredData(r,locale,"https://tractorvs.com/")["@graph"].find(n=>n["@type"]==="ImageObject");
        assert.ok(image);
        assert.equal(image.caption,caption);
        assert.equal(image.acquireLicensePage,photo.sourcePage);
        assert.equal(image.license,photo.licenseUrl);
        assert.equal(image.creator.name,photo.photographer);
      }
    }
  }
});
function dimensions(b){
  assert.equal(b.readUInt16BE(0),0xffd8);assert.equal(b.readUInt16BE(b.length-2),0xffd9);
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  for(let i=2;i<b.length-2;){assert.equal(b[i++],0xff);while(b[i]===0xff)i++;const marker=b[i++];assert.notEqual(marker,0xda);const len=b.readUInt16BE(i);assert.ok(len>=2&&i+len<=b.length);if(sof.has(marker))return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=len;}
  assert.fail("Missing JPEG frame header");
}
test("all fifteen existing donor JPEG bytes and native dimensions remain unchanged",()=>{
  const assets=proof.groups.flatMap(g=>g.derivatives.map(a=>({...a,sourceDimensions:g.sourceDimensions})));
  assert.equal(assets.length,15);
  assert.equal(new Set(assets.map(a=>a.path)).size,15);
  for(const a of assets){
    const b=readFileSync(new URL("../../"+a.path,import.meta.url));
    assert.equal(b.length,a.bytes,a.path);
    assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256,a.path);
    assert.deepEqual(dimensions(b),[a.width,a.height],a.path);
    assert.ok(a.width<=a.sourceDimensions.width&&a.height<=a.sourceDimensions.height,"No upscale: "+a.path);
  }
});
