import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {analyzeCiHistory} from "./ci-run-timing.mjs";

const validSha=sha=>typeof sha==="string"&&/^[0-9a-f]{40}$/.test(sha);
const counts=rows=>{
 const out=Object.create(null);
 for(const r of rows){const key=r.status==="completed"?(r.conclusion||"unknown"):(r.status||"unknown");out[key]=(out[key]||0)+1;}
 return {...out};
};
const time=(start,end)=>{
 const a=typeof start==="string"?Date.parse(start):NaN,b=typeof end==="string"?Date.parse(end):NaN;
 return Number.isFinite(a)&&Number.isFinite(b)&&b>=a?b-a:null;
};
const distribution=values=>{
 const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
 return a.length?{samples:a.length,medianMs:a[Math.ceil(a.length*.5)-1],p95Ms:a[Math.ceil(a.length*.95)-1]}:null;
};
export function summarizeThroughput(input){
 const runs=Array.isArray(input)?input:input?.workflow_runs;
 // Same validation and duration definitions as existing timing script.
 const overall=analyzeCiHistory(runs);
 const workflows=new Map(),heads=new Map(),steps=new Map();
 for(const run of runs){
  const workflow=String(run.path||run.name||"unknown"),event=String(run.event||"unknown");
  const key=JSON.stringify([workflow,event]);
  if(!workflows.has(key))workflows.set(key,{workflow,event,runs:[]});
  workflows.get(key).runs.push(run);
  // Count only repetitions within the same event, workflow and exact SHA.
  // These are review candidates, NOT proof that a run was unnecessary.
  if(workflow!=="unknown"&&event!=="unknown"&&validSha(run.head_sha)){
   const h=JSON.stringify([workflow,event,run.head_sha]);
   if(!heads.has(h))heads.set(h,{workflow,event,sha:run.head_sha,ids:[]});
   heads.get(h).ids.push(run.id);
  }
  if(run.status!=="completed"||run.conclusion!=="success")continue;
  for(const job of Array.isArray(run.jobs)?run.jobs:[]){
   if(job.conclusion!=="success")continue;
   for(const step of Array.isArray(job.steps)?job.steps:[]){
    if(step.conclusion!=="success")continue;
    const duration=time(step.started_at,step.completed_at);
    if(duration===null)continue;
    const k=JSON.stringify([workflow,event,String(job.name||"unknown"),String(step.name||"unknown")]);
    if(!steps.has(k))steps.set(k,{workflow,event,job:String(job.name||"unknown"),step:String(step.name||"unknown"),durations:[]});
    steps.get(k).durations.push(duration);
   }
  }
 }
 return {
  runs:runs.length,outcomes:counts(runs),overall,
  workflows:[...workflows.values()].map(({workflow,event,runs})=>({workflow,event,runs:runs.length,outcomes:counts(runs),timing:analyzeCiHistory(runs)})).sort((a,b)=>b.runs-a.runs),
  repeatedExactHead:[...heads.values()].filter(h=>h.ids.length>1).sort((a,b)=>b.ids.length-a.ids.length),
  successfulSteps:[...steps.values()].map(({durations,...metadata})=>({...metadata,...distribution(durations)})).sort((a,b)=>b.p95Ms-a.p95Ms),
  caveats:["Repeated exact-head runs may be legitimate; investigate before removing.","Missing timestamps are excluded, not zero. Successful step distributions are not critical-path or runner-queue estimates.","Compare equivalent scopes, runner capacity and warm/cold cache before asserting savings."]
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv[2])throw Error("Usage: node site/scripts/ci-throughput-report.mjs history.json");
 console.log(JSON.stringify(summarizeThroughput(JSON.parse(readFileSync(process.argv[2],"utf8"))),null,2));
}
