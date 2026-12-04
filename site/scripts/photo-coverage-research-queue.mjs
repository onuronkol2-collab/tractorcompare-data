// Read-only planning inventory. No network, database, image or registry writes.
// The input is a historical, explicitly bounded 495-record evidence cohort,
// NOT a fresh public catalogue snapshot and not proof that images serve live.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {tractorPhotos} from "../src/lib/tractor-photos.ts";

const evidenceUrl=new URL("../docs/photo-bulk-completion-evidence-20261130.json",import.meta.url);
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const fileId=/^[a-z0-9-]+$/;
const order=(a,b)=>a<b?-1:a>b?1:0;
const identity=row=>row&&typeof row.tractorId==="string"&&uuid.test(row.tractorId)&&
 typeof row.brand==="string"&&!!row.brand.trim()&&typeof row.model==="string"&&!!row.model.trim();
const same=(a,b)=>a.brand===b.brand&&a.model===b.model;
export function readPhotoResearchCohort(){
 return JSON.parse(readFileSync(evidenceUrl,"utf8"));
}
export function derivePhotoResearchQueue(evidence,{lookup=tractorPhotos}={}){
 const c=evidence?.coverage;
 if(!c||!Number.isSafeInteger(c.total)||c.total<=0||typeof lookup!=="function"||
    !["beforeCoveredRows","addedRows","remainingRows","removedRows","initialMissingResearchRows"].every(key=>Array.isArray(c[key])))
  throw Error("Incomplete historical photo cohort");
 const rows=new Map(),removed=new Set(),review=new Map();
 const beforeCoveredIds=new Set(),initialMissingIds=new Set();
 for(const row of c.removedRows){
  if(!identity(row)||removed.has(row.tractorId))throw Error("Invalid removed-photo identity");
  removed.add(row.tractorId);
 }
 for(const key of ["beforeCoveredRows","addedRows","remainingRows"]){
  const seen=new Set();
  for(const row of c[key]){
   if(!identity(row)||seen.has(row.tractorId))throw Error("Invalid or duplicate photo cohort row");
   seen.add(row.tractorId);
   if(key==="beforeCoveredRows")beforeCoveredIds.add(row.tractorId);
   if(key==="addedRows"||(key==="remainingRows"&&!removed.has(row.tractorId)))initialMissingIds.add(row.tractorId);
   const old=rows.get(row.tractorId);
   if(old&&(!same(old,row)||key!=="remainingRows"||old.cohort!=="beforeCoveredRows"||!removed.has(row.tractorId)))
    throw Error("Conflicting photo cohort identity: "+row.tractorId);
   rows.set(row.tractorId,{tractorId:row.tractorId,brand:row.brand,model:row.model,cohort:key});
  }
 }
 if(rows.size!==c.total)throw Error("Historical photo cohort count mismatch");
 for(const row of c.removedRows){
  const current=rows.get(row.tractorId);
  if(!beforeCoveredIds.has(row.tractorId)||!current||!same(current,row)||current.cohort!=="remainingRows")
   throw Error("Removed record must exist in both before-covered and remaining cohorts");
 }
 for(const row of c.initialMissingResearchRows){
  const current=rows.get(row?.tractorId);
  if(!identity(row)||!current||!same(current,row)||!initialMissingIds.has(row.tractorId)||review.has(row.tractorId))
   throw Error("Conflicting prior photo research identity");
  review.set(row.tractorId,row);
 }
 if(review.size!==initialMissingIds.size)throw Error("Incomplete initial missing-photo research history");
 // When the historical record declares totals, verify them against its
 // disjoint UUID sets, not the current registry (which can change later).
 const historicalCounts={beforeCovered:beforeCoveredIds.size,initialMissing:initialMissingIds.size,
  newlyCovered:c.addedRows.length,removedIncorrect:removed.size,
  afterCovered:beforeCoveredIds.size+c.addedRows.length-removed.size,afterMissing:c.remainingRows.length};
 for(const [key,value] of Object.entries(historicalCounts)){
  if(Object.hasOwn(c,key)&&c[key]!==value)throw Error("Historical photo count mismatch: "+key);
 }
 const missing=[],covered=[],byBrand=new Map();
 for(const row of rows.values()){
  const {tractorId,brand,model}=row;
  // Use the same production UUID/model/brand matching function, never
  // infer coverage from the presence of a filename or a similar name.
  const matches=lookup({tractor_id:tractorId,brand_name:brand,model_name:model});
  if(!Array.isArray(matches)||matches.some(photo=>typeof photo?.fileId!=="string"||!fileId.test(photo.fileId)))
   throw Error("Invalid approved-photo lookup: "+tractorId);
  const sourceFileIds=[...new Set(matches.map(photo=>photo.fileId))].sort(order);
  const counts=byBrand.get(brand)??{brand,total:0,covered:0,missing:0};
  counts.total++;
  if(sourceFileIds.length){
   counts.covered++;
   covered.push({tractorId,brand,model,sourceFileIds});
  }else{
   counts.missing++;
   const prior=review.get(tractorId);
   missing.push({tractorId,brand,model,
    status:"research_only_no_approved_match",
    priorReview:prior?{status:typeof prior.status==="string"?prior.status:null,
     reason:typeof prior.reason==="string"?prior.reason:null}:null,
    previouslyRemovedIncorrectMatch:removed.has(tractorId)
   });
  }
  byBrand.set(brand,counts);
 }
 const brands=[...byBrand.values()].sort((a,b)=>b.missing-a.missing||order(a.brand,b.brand));
 const priority=new Map(brands.map((row,i)=>[row.brand,i]));
 const rowOrder=(a,b)=>priority.get(a.brand)-priority.get(b.brand)||order(a.model,b.model)||order(a.tractorId,b.tractorId);
 missing.sort(rowOrder);
 covered.sort(rowOrder);
 return {
  schemaVersion:1,
  scope:"historical_20261130_catalogue_cohort_current_registry",
  sourceEvidence:"site/docs/photo-bulk-completion-evidence-20261130.json",
  historicalBaselineSha:evidence.baselineMainSha??null,
  currentLiveCatalogueVerified:false,
  liveImageBytesVerified:false,
  newSourceRightsGranted:false,
  total:rows.size,covered:covered.length,missing:missing.length,
  brands,missingRecords:missing,coveredRecords:covered
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  console.log(JSON.stringify(derivePhotoResearchQueue(readPhotoResearchCohort()),null,2));
 }catch(error){
  console.error("PHOTO_RESEARCH_QUEUE_FAILED "+String(error?.message||error));
  process.exitCode=1;
 }
}
