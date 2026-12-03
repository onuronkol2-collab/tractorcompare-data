import test from "node:test";
import assert from "node:assert/strict";
import {derivePhotoResearchQueue,readPhotoResearchCohort} from "../scripts/photo-coverage-research-queue.mjs";
import {tractorPhotos} from "../src/lib/tractor-photos.ts";

const id=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const row=(n,brand,model)=>({tractorId:id(n),brand,model});
const a=row(1,"Brand A","Same"),b=row(2,"Brand A","Same"),c=row(3,"Brand B","Other"),d=row(4,"Brand A","Old");
const fixture=()=>({coverage:{total:4,beforeCovered:2,initialMissing:2,newlyCovered:1,removedIncorrect:1,afterCovered:2,afterMissing:2,beforeCoveredRows:[a,d],addedRows:[c],remainingRows:[b,d],removedRows:[d],initialMissingResearchRows:[{...b,status:"unverified",reason:"Market variant differs"},{...c,status:"approved",reason:"Exact licensed match"}]}});
const lookup=record=>record.tractor_id===a.tractorId?[{fileId:"photo-a"}]:record.tractor_id===c.tractorId?[{fileId:"photo-c"}]:[];

test("exact identities distinguish identical names; stale approval cannot mark a missing record covered",()=>{
 const result=derivePhotoResearchQueue(fixture(),{lookup});
 assert.equal(result.total,4);
 assert.equal(result.covered,2);
 assert.equal(result.missing,2);
 assert.deepEqual(result.brands,[{brand:"Brand A",total:3,covered:1,missing:2},{brand:"Brand B",total:1,covered:1,missing:0}]);
 assert.deepEqual(result.missingRecords.map(x=>x.tractorId),[d.tractorId,b.tractorId]);
 assert.equal(result.missingRecords[0].previouslyRemovedIncorrectMatch,true);
 assert.equal(result.missingRecords[1].priorReview.reason,"Market variant differs");
 assert.equal(result.currentLiveCatalogueVerified,false);
 assert.equal(result.liveImageBytesVerified,false);
 assert.equal(result.newSourceRightsGranted,false);
 assert.deepEqual(result,derivePhotoResearchQueue(fixture(),{lookup}));
});
test("malformed, conflicting and incomplete cohorts fail closed",()=>{
 for(const mutate of [
  e=>e.coverage.total=5,
  e=>e.coverage.remainingRows.push(b),
  e=>e.coverage.remainingRows[1]={...d,model:"Changed"},
  e=>e.coverage.removedRows=[],
  e=>e.coverage.initialMissingResearchRows[0]={...b,brand:"Wrong"},
  e=>e.coverage.addedRows[0]={...c,tractorId:"bad"}
 ]){
  const e=fixture();mutate(e);assert.throws(()=>derivePhotoResearchQueue(e,{lookup}));
 }
 assert.throws(()=>derivePhotoResearchQueue(fixture(),{lookup:()=>[{fileId:"../unapproved"}]}),/Invalid approved-photo lookup/);
});
test("historical removals, initial research and declared counts must reconcile exactly",()=>{
 for(const [mutate,reason] of [
  [e=>e.coverage.removedRows.push(b),/Removed record must exist/],
  [e=>e.coverage.initialMissingResearchRows.pop(),/Incomplete initial missing-photo research history/],
  [e=>e.coverage.initialMissingResearchRows[1]=a,/Conflicting prior photo research identity/],
  [e=>e.coverage.initialMissingResearchRows[1]=d,/Conflicting prior photo research identity/],
  ...["beforeCovered","initialMissing","newlyCovered","removedIncorrect","afterCovered","afterMissing"].map(key=>[e=>e.coverage[key]++,new RegExp("Historical photo count mismatch: "+key)])
 ]){
  const e=fixture();mutate(e);assert.throws(()=>derivePhotoResearchQueue(e,{lookup}),reason);
 }
 // The historical counts are not the current approval state. A later
 // independently approved match may leave the queue without rewriting history.
 const later=derivePhotoResearchQueue(fixture(),{lookup:record=>record.tractor_id===b.tractorId?[{fileId:"later-approved"}]:lookup(record)});
 assert.equal(later.covered,3);assert.equal(later.missing,1);
});
test("historical 495-record cohort uses actual approved registry and reconciles every UUID without freezing future additions",()=>{
 const evidence=readPhotoResearchCohort();
 const result=derivePhotoResearchQueue(evidence);
 assert.equal(result.total,495);
 assert.equal(result.covered+result.missing,result.total);
 const records=[...result.coveredRecords,...result.missingRecords];
 assert.equal(new Set(records.map(row=>row.tractorId)).size,result.total);
 assert.equal(result.brands.reduce((n,x)=>n+x.total,0),result.total);
 assert.equal(result.brands.reduce((n,x)=>n+x.missing,0),result.missing);
 for(const record of records){
  const actual=[...new Set(tractorPhotos({tractor_id:record.tractorId,brand_name:record.brand,model_name:record.model}).map(p=>p.fileId))].sort();
  assert.deepEqual(actual,record.sourceFileIds??[],record.tractorId);
 }
 // Newly reviewed sources automatically leave the research queue.
 const missing=new Set(result.missingRecords.map(row=>row.tractorId));
 for(const record of result.coveredRecords)assert.equal(missing.has(record.tractorId),false);
});
