import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const SHA=/^[a-f0-9]{40}$/;
const timestamp=value=>{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value))throw Error("Missing or invalid UTC timestamp");
 const n=Date.parse(value);
 if(!Number.isFinite(n))throw Error("Invalid UTC timestamp");
 return n;
};
const interval=(a,b)=>{const start=timestamp(a),end=timestamp(b);if(end<start)throw Error("Reversed interval");return {start,end,ms:end-start}};
const positiveInt=n=>Number.isSafeInteger(n)&&n>0;
const validPath=s=>typeof s==="string"&&s.length>0&&s.length<=256;
const iso=n=>new Date(n).toISOString();

// Read-only timing diagnostic for a caller's explicitly enumerated, successful
// exact-head technical workflows. It cannot certify required checks, reviewer
// identity, merge eligibility, or live production. Missing evidence is an error.
export function analyzeCriticalEnvelope({headSha,expectedWorkflows,runs}={}){
 if(typeof headSha!=="string"||!SHA.test(headSha)||!Array.isArray(expectedWorkflows)||!expectedWorkflows.length||expectedWorkflows.length>100||
    expectedWorkflows.some(p=>!validPath(p))||new Set(expectedWorkflows).size!==expectedWorkflows.length||
    !Array.isArray(runs)||runs.length!==expectedWorkflows.length)throw Error("Invalid workflow inventory");
 const seenPaths=new Set(),seenIds=new Set(),seenJobs=new Set(),intervals=[],workflowRows=[];
 for(const run of runs){
  if(!run||!positiveInt(run.id)||seenIds.has(run.id)||!expectedWorkflows.includes(run.path)||seenPaths.has(run.path)||
     run.head_sha!==headSha||run.status!=="completed"||run.conclusion!=="success"||!positiveInt(run.run_attempt)||
     !Array.isArray(run.jobs)||!run.jobs.length)throw Error("Missing, duplicate, failed or wrong-head workflow");
  seenPaths.add(run.path);seenIds.add(run.id);
  const window=interval(run.created_at,run.updated_at);
  const started=timestamp(run.run_started_at);
  if(started<window.start||started>window.end)throw Error("Run start outside workflow");
  let runnerMs=0;const jobs=[];
  for(const job of run.jobs){
   if(!job||!positiveInt(job.id)||seenJobs.has(job.id)||job.run_id!==run.id||job.status!=="completed"||
      !["success","skipped"].includes(job.conclusion)||typeof job.name!=="string"||!job.name)throw Error("Invalid or incomplete job");
   seenJobs.add(job.id);
   if(job.conclusion==="skipped"){jobs.push({id:job.id,name:job.name,skipped:true});continue}
   const j=interval(job.started_at,job.completed_at);
   if(j.start<window.start||j.end>window.end)throw Error("Job outside workflow");
   if(!Array.isArray(job.steps))throw Error("Missing job step inventory");
   const steps=job.steps.filter(step=>step.conclusion==="success").map(step=>{
    const t=interval(step.started_at,step.completed_at);
    if(t.start<j.start||t.end>j.end)throw Error("Step outside job");
    return {name:step.name,ms:t.ms};
   }).sort((a,b)=>b.ms-a.ms);
   intervals.push(j);runnerMs+=j.ms;
   jobs.push({id:job.id,name:job.name,ms:j.ms,startedAt:iso(j.start),completedAt:iso(j.end),steps});
  }
  if(!jobs.some(j=>!j.skipped))throw Error("No executed jobs");
  workflowRows.push({id:run.id,path:run.path,wallMs:window.ms,runnerMs,createdAt:iso(window.start),completedAt:iso(window.end),dispatchMs:started-window.start,jobs});
 }
 const first=Math.min(...workflowRows.map(r=>timestamp(r.createdAt))),last=Math.max(...workflowRows.map(r=>timestamp(r.completedAt)));
 const sorted=workflowRows.sort((a,b)=>timestamp(b.completedAt)-timestamp(a.completedAt)||a.path.localeCompare(b.path));
 const events=intervals.flatMap(i=>i.ms===0?[]:[[i.start,1],[i.end,-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let busyMs=0,active=0,peak=0,previous=first;
 for(const [at,delta] of events){if(active>0)busyMs+=at-previous;active+=delta;peak=Math.max(peak,active);previous=at}
 const wallMs=last-first;
 return {headSha,wallMs,runnerMs:sorted.reduce((sum,row)=>sum+row.runnerMs,0),runnerBusyUnionMs:busyMs,
   noRecordedSuccessfulJobMs:wallMs-busyMs,peakObservedSuccessfulJobs:peak,
   lastFinishingWorkflow:sorted[0].path,otherWorkflowEnvelopeMs:sorted.length>1?Math.max(...sorted.slice(1).map(r=>timestamp(r.completedAt)))-first:null,
   workflows:sorted,advisoryOnly:true,
   caveats:["Only enumerated technical workflows; not full PR/release approval, CodeRabbit or live deployment unless separately measured.","Last finishing workflow is an observed bottleneck, not a proven causal dependency graph.","Job sums are resource consumption; interval union is not queue time. Skipped jobs are listed, not certified as safe. Verify raw API provenance."]};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv[2])throw Error("Usage: node site/scripts/ci-critical-path.mjs snapshot.json");
 console.log(JSON.stringify(analyzeCriticalEnvelope(JSON.parse(readFileSync(process.argv[2],"utf8"))),null,2));
}
