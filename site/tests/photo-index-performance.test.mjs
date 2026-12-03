import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {APPROVED_TRACTOR_PHOTOS,photoMatchesTractor,tractorPhotos,primaryTractorPhoto} from "../src/lib/tractor-photos.ts";
test("indexed gallery and primary lookup equal the original full identity-gated scan for every approved source and explicit target",()=>{
 const fixtures=new Map();
 const add=(brand_name,model_name,tractor_id)=>{
  const row={brand_name,model_name,...(tractor_id===undefined?{}:{tractor_id})};
  fixtures.set(JSON.stringify(row),row);
 };
 for(const photo of APPROVED_TRACTOR_PHOTOS){
  for(const id of [undefined,"synthetic-wrong-uuid",photo.tractorId]){
   add(photo.brand,photo.model,id);
   add(photo.brand.toUpperCase()," "+photo.model+" ",id);
  }
  for(const target of photo.illustrativeOn??[]){
   add(photo.brand,target.model,target.tractorId);
   add(photo.brand,target.model,undefined);
   add(photo.brand,target.model,"synthetic-wrong-uuid");
   add(photo.brand,target.model+" invalid model",target.tractorId);
   add("Unrelated manufacturer",target.model,target.tractorId);
  }
 }
 add("Unknown brand","Unknown model",undefined);
 for(const row of fixtures.values()){
  const expected=APPROVED_TRACTOR_PHOTOS.filter(photo=>photoMatchesTractor(photo,row));
  assert.deepEqual(tractorPhotos(row),expected,JSON.stringify(row));
  assert.equal(primaryTractorPhoto(row),expected[0]??null,JSON.stringify(row));
 }
 assert.ok(fixtures.size>APPROVED_TRACTOR_PHOTOS.length);
});
test("index contains only curated model and representative targets and always rechecks identity",()=>{
 const source=readFileSync(new URL("../src/lib/tractor-photos.ts",import.meta.url),"utf8");
 assert.match(source,/const models=new Set\(\[norm\(photo.model\),\.\.\.\(photo.illustrativeOn\?\?\[\]\).map\(item=>norm\(item.model\)\)\]\)/);
 assert.match(source,/photoCandidates\(tractor\).filter\(photo=>photoMatchesTractor\(photo,tractor\)\)/);
 assert.match(source,/photoCandidates\(tractor\).find\(photo=>photoMatchesTractor\(photo,tractor\)\)/);
});
