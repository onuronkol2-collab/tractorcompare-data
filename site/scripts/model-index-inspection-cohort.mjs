/** Local, private, deterministic sampling for an indexing incident.
 * No provider calls or indexing writes. A comparison/control is an observation,
 * not a randomized experiment, index-state proof or a traffic prediction. */
import {readFileSync,statSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {comparePageEvidence,pageEvidenceReview} from "./growth-evidence-review.mjs";
import {modelIncidentTargets,MAX_INCIDENT_URLS} from "./model-indexing-incident.mjs";

function modelTarget(row){
 if(row.pageType!=="model")return null;
 try{return modelIncidentTargets([row.url])[0]}catch{return null}
}
const descending=(a,b)=>b.previousImpressions-a.previousImpressions||a.url.localeCompare(b.url);
function roundRobin(rows,limit){
 const groups=new Map();
 for(const row of [...rows].sort(descending)){
  const group=groups.get(row.locale)??[];group.push(row);groups.set(row.locale,group);
 }
 const result=[];
 while(result.length<limit&&[...groups.values()].some(group=>group.length)){
  for(const group of groups.values()){
   if(group.length)result.push(group.shift());
   if(result.length===limit)break;
  }
 }
 return result;
}
export function modelIndexInspectionCohort(previous,current,inventory,{minImpressions=10,lossFraction=.5,stableFraction=.2,affectedLimit=18,controlLimit=8,outsideLimit=4}={}){
 if(!Array.isArray(inventory)||!inventory.length||inventory.length>30000||inventory.some(u=>typeof u!=="string")||new Set(inventory).size!==inventory.length)throw Error("Expected a unique current canonical inventory");
 if(!Number.isSafeInteger(minImpressions)||minImpressions<1||!Number.isFinite(lossFraction)||lossFraction<=0||lossFraction>1||!Number.isFinite(stableFraction)||stableFraction<0||stableFraction>=lossFraction||
    ![affectedLimit,controlLimit,outsideLimit].every(n=>Number.isSafeInteger(n)&&n>=0)||affectedLimit<1||affectedLimit+controlLimit+outsideLimit>MAX_INCIDENT_URLS)throw Error("Invalid cohort limits");
 // Validate supplied inventory using existing canonical rules, but keep past
 // exact model observations outside the current inventory in a separate group.
 pageEvidenceReview(previous,{inventory});
 const review=comparePageEvidence(previous,current);
 if(!review.comparableObservedDailyWindows)return {ready:false,reason:"incomplete-or-nonadjacent-reporting-windows",targets:[],rows:[],previousMissingDates:review.previous.daily.missingDates,currentMissingDates:review.current.daily.missingDates};
 const present=new Set(inventory),currentByUrl=new Map(review.current.records.map(row=>[row.url,row]));
 const affected=[],stable=[],outside=[];
 for(const row of review.previous.records){
  const target=modelTarget(row);if(!target||row.impressions<minImpressions)continue;
  const next=currentByUrl.get(row.url);
  const loss=next?row.impressions-next.impressions:null;
  const reason=!next?"not-returned-current":loss>=row.impressions*lossFraction?"observed-decline":null;
  const evidence={url:row.url,locale:target.locale,previousImpressions:row.impressions,currentImpressions:next?.impressions??null,previousPosition:row.position,currentPosition:next?.position??null,listedInSuppliedInventory:present.has(row.url)};
  if(!present.has(row.url)){if(reason)outside.push({...evidence,reason,cohort:"outside-inventory-review"});continue}
  if(reason){affected.push({...evidence,reason,cohort:"affected"});continue}
  if(next&&next.impressions>=minImpressions&&Math.abs(loss)<=row.impressions*stableFraction)stable.push({...evidence,reason:"observed-stable-impressions",cohort:"same-locale-control"});
 }
 const selectedAffected=roundRobin(affected,affectedLimit),selectedOutside=roundRobin(outside,outsideLimit);
 const controls=[],used=new Set();
 // Match first across the locales represented by affected URLs, then a second
 // per locale as capacity permits. Nearest prior exposure is a descriptive match.
 const eligibleLocales=new Set(selectedAffected.map(r=>r.locale));
 const anchors=roundRobin(selectedAffected,selectedAffected.length);
 for(const anchor of anchors){
  if(controls.length>=controlLimit)break;
  const eligible=stable.filter(r=>r.locale===anchor.locale&&!used.has(r.url)&&r.previousImpressions>=anchor.previousImpressions/2&&r.previousImpressions<=anchor.previousImpressions*2);
  eligible.sort((a,b)=>Math.abs(Math.log(a.previousImpressions/anchor.previousImpressions))-Math.abs(Math.log(b.previousImpressions/anchor.previousImpressions))||descending(a,b));
  if(!eligible.length)continue;
  const row=eligible[0];used.add(row.url);controls.push({...row,matchedAffectedUrl:anchor.url});
 }
 const rows=[...selectedAffected,...controls,...selectedOutside];
 const targets=rows.map(r=>r.url);
 if(targets.length)modelIncidentTargets(targets);
 return {ready:targets.length>0,reason:targets.length?"bounded-observation-cohort":"no-eligible-model-observations",targets,rows,
  counts:{eligibleAffected:affected.length,eligibleStableSameLocale:stable.filter(r=>eligibleLocales.has(r.locale)).length,eligibleOutsideInventory:outside.length,selectedAffected:selectedAffected.length,selectedControls:controls.length,selectedOutsideInventory:selectedOutside.length},
  interpretation:"Returned Search Console page observations and caller-supplied inventory only. Missing rows are unknown, not zero. Controls are descriptive same-language, within a factor of two of prior exposure, not causal evidence. Outside-inventory URLs require eligibility review, not indexing. No result establishes current Google index status, crawl access or recovery. Keep real URLs/report rows private."};
}
function readPrivate(path){
 const s=statSync(path);if(!s.isFile()||s.size>16_000_000)throw Error("Invalid input file");
 const b=readFileSync(path);if(b.length>16_000_000)throw Error("Oversize input");return JSON.parse(b.toString("utf8"));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [previous,current,inventory,...extra]=process.argv.slice(2);
  if(!previous||!current||!inventory||extra.length)throw Error("Expected three private JSON files");
  const result=modelIndexInspectionCohort(readPrivate(previous),readPrivate(current),readPrivate(inventory));
  console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=1;
 }catch{console.error("Index inspection cohort refused invalid or unavailable private evidence.");process.exitCode=2;}
}
