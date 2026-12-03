// Read-only diagnostic. Actual timestamps, not assumed queue durations or
// invented savings. A successful profile is not a release authorization.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const MATRIX=["chromium, chromium, 1/1, chromium","firefox, firefox, 1/1, firefox","webkit, webkit, 1/2, webkit-shard-1","webkit, webkit, 2/2, webkit-shard-2","mobile-chromium, chromium, 1/1, mobile-chromium"].map(s=>"browser-projects ("+s+")");
const aggregate="browser-smoke",workflow=".github/workflows/playwright-accessibility.yml";
const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const at=s=>{
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(s))throw Error("Invalid UTC timestamp");
 const n=Date.parse(s);if(!Number.isFinite(n))throw Error("Invalid UTC timestamp");return n;
};
const elapsed=(a,b)=>{if(b<a)throw Error("Reversed timestamp");return b-a;};
function phase(job,name){
 const matching=job.steps.filter(s=>s.name===name);
 if(matching.length!==1||matching[0].status!=="completed"||matching[0].conclusion!=="success")throw Error("Missing or unsuccessful step: "+name);
 const start=at(matching[0].started_at),end=at(matching[0].completed_at),ms=elapsed(start,end);
 if(start<at(job.started_at)||end>at(job.completed_at))throw Error("Step outside job");
 return {start,end,ms};
}
export function profileBrowserJobs({run,jobs}={}){
 if(!run||run.path!==workflow||!["pull_request","workflow_dispatch","schedule"].includes(run.event)||!sha(run.head_sha)||!positive(run.id)||!positive(run.run_attempt)||run.status!=="completed"||run.conclusion!=="success"||!Array.isArray(jobs)||jobs.length!==6)throw Error("Incomplete successful browser workflow");
 const created=at(run.created_at),finished=at(run.updated_at),wallMs=elapsed(created,finished),seenIds=new Set(),seenNames=new Set();
 const rows=jobs.map(j=>{
  if(!j||!positive(j.id)||seenIds.has(j.id)||seenNames.has(j.name)||![...MATRIX,aggregate].includes(j.name)||j.run_id!==run.id||j.run_attempt!==run.run_attempt||j.head_sha!==run.head_sha||j.status!=="completed"||j.conclusion!=="success"||!Array.isArray(j.steps))throw Error("Missing, duplicate, wrong-head or unsuccessful browser job");
  seenIds.add(j.id);seenNames.add(j.name);
  const c=at(j.created_at),start=at(j.started_at),end=at(j.completed_at),jobMs=elapsed(start,end),preStartMs=elapsed(c,start);
  if(c<created||end>finished)throw Error("Job outside workflow");
  if(j.name===aggregate){phase(j,"Require success of all four projects including both WebKit shards");return {name:j.name,id:j.id,jobMs,preStartMs,start,end};}
  const npm=phase(j,"Install production build dependencies from lockfile"),tools=phase(j,"Install pinned test-only tools without modifying repository lockfile"),install=phase(j,"Install only the required engine"),build=phase(j,"Build inert local TractorVS pages"),test=phase(j,"Execute complete project smoke and axe accessibility baseline");
  const phases=[npm,tools,install,build,test];
  if(phases.some((p,i)=>i>0&&phases[i-1].end>p.start)||test.ms<=0||install.ms<=0)throw Error("Overlapping or empty browser phases");
  return {name:j.name,id:j.id,jobMs,preStartMs,start,end,npmMs:npm.ms,toolsMs:tools.ms,installMs:install.ms,buildMs:build.ms,testMs:test.ms,otherMs:jobMs-phases.reduce((sum,p)=>sum+p.ms,0),installShare:install.ms/jobMs};
 });
 const shards=rows.filter(j=>j.name!==aggregate),gate=rows.find(j=>j.name===aggregate);
 if(shards.length!==5||!gate||gate.start<Math.max(...shards.map(j=>j.end)))throw Error("Incomplete or prematurely started aggregate");
 const last=shards.slice().sort((a,b)=>b.end-a.end)[0],slowInstall=shards.slice().sort((a,b)=>b.installMs-a.installMs)[0],slowTest=shards.slice().sort((a,b)=>b.testMs-a.testMs)[0];
 return {runId:run.id,attempt:run.run_attempt,headSha:run.head_sha,wallMs,runnerMs:rows.reduce((sum,j)=>sum+j.jobMs,0),shards,aggregate:gate,lastFinishingShard:last.name,slowestInstallShard:slowInstall.name,slowestExecutionShard:slowTest.name,installDominatesLastShard:last.installMs>last.jobMs/2,
 advisoryOnly:true,note:"preStartMs is created-to-start, not a proven cause or pure runner queue; install includes native dependencies and browser download or the explicitly selected container pull. Confirm the underlying cause with real logs. Do not infer causality or promotion from different SHAs."};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv[2])throw Error("Usage: node site/scripts/browser-ci-job-profile.mjs observed.json");
 const raw=JSON.parse(readFileSync(process.argv[2],"utf8"));
 console.log(JSON.stringify((Array.isArray(raw)?raw:raw.runs).map(profileBrowserJobs),null,2));
}
