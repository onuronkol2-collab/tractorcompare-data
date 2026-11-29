import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assessProductionBarrier,inspectProductionBarrier,assertProductionSettled,waitForProductionBarrier,PRODUCTION_REQUIRED_JOBS} from "../../scripts/tractorvs-production-barrier.mjs";
const base="a".repeat(40),repo="onuronkol2-collab/tractorcompare-data",at="2026-11-27T17:00:00Z",end="2026-11-27T17:10:00Z";
function fixture(){
 const run={id:12,run_attempt:1,path:".github/workflows/tractorvs-compare-live-browser-qa.yml",head_sha:base,head_branch:"main",repository:{full_name:repo},head_repository:{full_name:repo},event:"check_run",status:"completed",conclusion:"success",run_started_at:at};
 const jobs=PRODUCTION_REQUIRED_JOBS.map((name,i)=>({name,run_id:12,run_attempt:1,head_sha:base,status:"completed",conclusion:"success",completed_at:i===0?at:end}));
 const build={id:17,head_sha:base,name:"Workers Builds: tractorvs-site",app:{id:85455,slug:"cloudflare-workers-and-pages"},status:"completed",conclusion:"success",started_at:at,completed_at:at,details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/builds/f2ee903e-9920-4c08-9c5f-609a14db06f1"};
 return {base,builds:[build],runs:[run],jobsByRun:new Map([[12,jobs]])};
}
test("only one complete trusted exact-base production matrix permits next merge",()=>{
 const f=fixture();assert.equal(assessProductionBarrier(f).state,"ready");
 const rows=f.jobsByRun.get(12);
 for(const name of PRODUCTION_REQUIRED_JOBS)assert.equal(assessProductionBarrier({...f,jobsByRun:new Map([[12,rows.filter(j=>j.name!==name)]])}).state,"pending");
 for(const change of [{conclusion:"failure"},{conclusion:"skipped"},{head_sha:"b".repeat(40)},{run_attempt:2},{run_id:99}])
  assert.equal(assessProductionBarrier({...f,jobsByRun:new Map([[12,rows.map((j,i)=>i===2?{...j,...change}:j)]])}).state,"pending");
 for(const change of [{event:"pull_request"},{head_branch:"other"},{path:".github/workflows/other.yml"},{head_repository:{full_name:"fork/repo"}}])
  assert.equal(assessProductionBarrier({...f,runs:[{...f.runs[0],...change}]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[{...f.builds[0],app:{id:1}}]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[{...f.builds[0],completed_at:end}]}).state,"pending");
});

test("preview builds never satisfy or shadow production; every distinct production build must settle",()=>{
 const f=fixture(),production=f.builds[0];
 const preview={...production,id:99,details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/previews/fix-sitemap-release-freshness/builds/70bbb58e-ff93-4b89-871a-6f708918ca40"};
 assert.equal(assessProductionBarrier({...f,builds:[preview]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[production,preview]}).state,"ready");
 const active={...production,id:100,status:"in_progress",conclusion:null,completed_at:null,started_at:"2026-11-27T17:11:00Z",details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/builds/70bbb58e-ff93-4b89-871a-6f708918ca40"};
 assert.equal(assessProductionBarrier({...f,builds:[production,active]}).state,"pending");
 const duplicatePending={...production,id:16,status:"in_progress",conclusion:null,completed_at:null};
 assert.equal(assessProductionBarrier({...f,builds:[duplicatePending,production]}).state,"ready");
 const failedLatest={...active,id:101,status:"completed",conclusion:"failure",completed_at:"2026-11-27T17:12:00Z"};
 assert.equal(assessProductionBarrier({...f,builds:[production,failedLatest]}).state,"pending");
});

test("active trusted matrix blocks even with old complete proof; skipped trigger cannot count",()=>{
 const f=fixture(),active={...f.runs[0],id:13,status:"in_progress",conclusion:null};
 const jobsByRun=new Map(f.jobsByRun);jobsByRun.set(13,[{name:PRODUCTION_REQUIRED_JOBS[1],status:"in_progress"}]);
 assert.equal(assessProductionBarrier({...f,runs:[...f.runs,active],jobsByRun}).state,"pending");
 const queued={...active,id:14,status:"queued"};const queuedJobs=new Map(f.jobsByRun);queuedJobs.set(14,[]);
 assert.equal(assessProductionBarrier({...f,runs:[...f.runs,queued],jobsByRun:queuedJobs}).state,"pending");
 assert.equal(assessProductionBarrier({...f,runs:[{...active,status:"completed",conclusion:"skipped"}],jobsByRun}).state,"pending");
});
test("final barrier refuses stale served SHA and moved main; bounded wait never approves pending",async()=>{
 const api=async()=>({data:{object:{sha:base}}}),inspect=async()=>({state:"ready",runId:12,buildId:17});
 await assert.rejects(assertProductionSettled(api,base,{inspect,verifyServed:async()=>({status:"ready",expected:base,observed:"c".repeat(40)})}),/served release differs/);
 await assert.rejects(assertProductionSettled(async()=>({data:{object:{sha:"c".repeat(40)}}}),base,{inspect,verifyServed:async()=>({status:"ready",expected:base,observed:base})}),/Main changed/);
 assert.equal((await assertProductionSettled(api,base,{inspect,verifyServed:async()=>({status:"ready",expected:base,observed:base})})).state,"ready");
 let calls=0;await assert.rejects(waitForProductionBarrier(api,base,{attempts:2,pause:async()=>{},inspect:async()=>{calls++;return {state:"pending",reason:"test"};}}),/bounded wait expired/);assert.equal(calls,2);
});

test("both protected publishers share serialization and barrier changes trigger complete candidate CI",()=>{
 for(const file of ["playwright-accessibility","tractorvs-sitemap-history"]){
 const w=readFileSync(new URL("../../.github/workflows/"+file+".yml",import.meta.url),"utf8");
 const pr=w.split("  pull_request:\n")[1].split("\nconcurrency:")[0].split("\n  workflow_dispatch:")[0];
 assert.ok(pr.includes("scripts/tractorvs-production-barrier.mjs"));assert.ok(pr.includes("site/tests/production-release-barrier.test.mjs"));
 }
 const live=readFileSync(new URL("../../.github/workflows/tractorvs-compare-live-browser-qa.yml",import.meta.url),"utf8");
 const readiness=readFileSync(new URL("../../.github/workflows/tractorvs-release-readiness.yml",import.meta.url),"utf8");
 assert.ok(live.includes("contains(github.event.check_run.details_url, '/workers/services/view/tractorvs-site/production/builds/')"));
 assert.ok(readiness.includes("contains(github.event.check_run.details_url, '/workers/services/view/tractorvs-site/production/builds/')"));
 const owner=readFileSync(new URL("../../scripts/tractorvs-owner-test-release.mjs",import.meta.url),"utf8");
 const machine=readFileSync(new URL("../../scripts/tractorvs-protected-release-executor.mjs",import.meta.url),"utf8");
 assert.ok(owner.indexOf("await assertProductionSettled(api,base);",owner.indexOf("const result=await withAppToken"))<owner.indexOf('const m=(await write("/pulls/"+number+"/merge"'));
 assert.ok(machine.indexOf("await productionBarrier(api,base);")<machine.indexOf("const merged=await getResult"));
 for(const file of ["tractorvs-owner-test-release","tractorvs-protected-release-executor"]){const w=readFileSync(new URL("../../.github/workflows/"+file+".yml",import.meta.url),"utf8");assert.ok(w.includes("tractorvs-protected-candidate-release"));assert.match(w,/cancel-in-progress: false/);}
});


test("production proof selects the exact Cloudflare check on the server, not hundreds of unrelated main checks",async()=>{
 const f=fixture(),calls=[];
 const api=async path=>{
  calls.push(path);
  if(path==="/git/ref/heads/main")return {data:{object:{sha:base}}};
  const url=new URL(path,"https://api.github.com");
  const q=url.searchParams;
  if(url.pathname.endsWith("/check-runs")){
   assert.equal(q.get("filter"),"all");assert.equal(q.get("check_name"),"Workers Builds: tractorvs-site");assert.equal(q.get("app_id"),"85455");
   if(q.get("page")==="1")return {data:{check_runs:[{...f.builds[0],id:16,conclusion:"failure"}]},more:true};
   return {data:{check_runs:[f.builds[0]]},more:false};
  }
  if(url.pathname.endsWith("/runs")){assert.equal(q.get("head_sha"),base);assert.equal(q.get("branch"),"main");return {data:{workflow_runs:f.runs},more:false};}
  if(url.pathname.endsWith("/jobs"))return {data:{jobs:f.jobsByRun.get(12)},more:false};
  throw Error("Unexpected API "+path);
 };
 assert.deepEqual(await inspectProductionBarrier(api,base),{state:"ready",runId:12,buildId:17});
 assert.equal(calls.filter(x=>x.includes("/check-runs")).length,2);
});

test("filtered proof inventory still fails closed on real pagination overflow, foreign provider or latest failed build",async()=>{
 const f=fixture();const makeApi=(checks,more=false)=>async path=>{
  if(path==="/git/ref/heads/main")return {data:{object:{sha:base}}};
  if(path.includes("/check-runs?"))return {data:{check_runs:checks},more};
  if(path.includes("/runs?"))return {data:{workflow_runs:f.runs},more:false};
  if(path.includes("/jobs?"))return {data:{jobs:f.jobsByRun.get(12)},more:false};
  throw Error("Unexpected API "+path);
 };
 await assert.rejects(inspectProductionBarrier(makeApi([f.builds[0]],true),base),/Production proof pagination limit/);
 assert.equal((await inspectProductionBarrier(makeApi([{...f.builds[0],app:{id:1}}]),base)).state,"pending");
 assert.equal((await inspectProductionBarrier(makeApi([f.builds[0],{...f.builds[0],id:18,conclusion:"failure"}]),base)).state,"pending");
});

test("matching terminal preview retires only its own pending alias; real live proof remains mandatory",()=>{
 const f=fixture(),uuid="69ce1a2c-182b-4735-a6db-e080633a4459";
 const pending={...f.builds[0],id:141429848961,external_id:uuid,check_suite:{id:125213846236},status:"in_progress",conclusion:null,completed_at:null,details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/builds/"+uuid};
 const preview={...pending,id:141430156425,status:"completed",conclusion:"success",completed_at:end,details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/previews/branch/builds/"+uuid};
 assert.equal(assessProductionBarrier({...f,builds:[pending,preview,...f.builds]}).state,"ready");
 assert.equal(assessProductionBarrier({...f,builds:[pending,preview]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[pending,{...preview,check_suite:{id:99}},...f.builds]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[pending,{...preview,external_id:"wrong"},...f.builds]}).state,"pending");
 assert.equal(assessProductionBarrier({...f,builds:[pending,preview,...f.builds],runs:[],jobsByRun:new Map()}).state,"pending");
});
