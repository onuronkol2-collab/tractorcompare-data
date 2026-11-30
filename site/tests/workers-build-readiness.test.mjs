import test from "node:test";
import assert from "node:assert/strict";
import {classifyWorkersBuild,waitForWorkersBuild,productionWorkersBuilds,classifyProductionWorkersBuild} from "../scripts/workers-build-readiness.mjs";
const sha="a".repeat(40),other="b".repeat(40);
const check=(fields={})=>({id:1,name:"Workers Builds: tractorvs-site",head_sha:sha,app:{slug:"cloudflare-workers-and-pages"},status:"completed",conclusion:"success",...fields});
const reply=(...checks)=>({check_runs:checks});
test("only the trusted latest Workers build for exact SHA counts",()=>{
 assert.equal(classifyWorkersBuild(reply(check({head_sha:other}),check({app:{slug:"other-app"}})),sha).status,"pending");
 assert.equal(classifyWorkersBuild(reply(check(),check({id:2,status:"in_progress",conclusion:null})),sha).status,"pending");
 assert.equal(classifyWorkersBuild(reply(check({id:2,conclusion:"failure"}),check()),sha).status,"failed");
 assert.equal(classifyWorkersBuild(reply(check()),sha).status,"ready");
});
test("wait through missing and running checks without probing stale preview; fail closed on terminal error",async()=>{
 let calls=0,pauses=0;
 const options={sha,token:"test",attempts:3,pause:async()=>pauses++};
 const result=await waitForWorkersBuild({...options,fetchFn:async(url,opts)=>{
  assert.equal(url,"https://api.github.com/repos/onuronkol2-collab/tractorcompare-data/commits/"+sha+"/check-runs?filter=latest&per_page=100");
  assert.equal(opts.redirect,"error");calls++;
  return Response.json(calls===1?reply():calls===2?reply(check({status:"in_progress"})):reply(check()));
 }});
 assert.equal(result.status,"ready");assert.equal(calls,3);assert.equal(pauses,2);
 await assert.rejects(waitForWorkersBuild({...options,fetchFn:async()=>Response.json(reply(check({conclusion:"failure"})))}),/PREVIEW_BUILD_FAILED/);
 await assert.rejects(waitForWorkersBuild({...options,fetchFn:async()=>Response.json(reply())}),/PREVIEW_BUILD_PENDING/);
 await assert.rejects(waitForWorkersBuild({...options,fetchFn:async()=>new Response("",{status:429})}),/rate limited/);
});

test("single trusted check lookup rejects missing credentials and rate limits",async()=>{
 const {readWorkersBuild}=await import("../scripts/workers-build-readiness.mjs");
 await assert.rejects(readWorkersBuild({sha,token:""}),/Invalid Workers/);
 await assert.rejects(readWorkersBuild({sha,token:"test",fetchFn:async()=>new Response("",{status:429})}),/rate limited/);
 assert.equal((await readWorkersBuild({sha,token:"test",fetchFn:async()=>Response.json(reply(check()))})).status,"ready");
});

test("actual 29 November receipt collision retires only the matching preview alias",()=>{
 const sha="27f6c92c38253c1c97ffda0b3ad62d3fdcc33676",root="https://dash.cloudflare.com/42935faed946fdb2a2171156eaa7c221/workers/services/view/tractorvs-site/production/";
 const make=(id,uuid,fields={})=>check({id,head_sha:sha,app:{id:85455,slug:"cloudflare-workers-and-pages"},external_id:uuid,check_suite:{id:125213846236},details_url:root+"builds/"+uuid,started_at:"2026-11-29T17:19:49Z",completed_at:"2026-11-29T17:22:13Z",...fields});
 const good="5d0cb8c5-8bb6-45c5-99e0-a20c9f7e3001",alias="69ce1a2c-182b-4735-a6db-e080633a4459";
 const prod=make(141428714387,good),old=make(141427997019,good,{status:"in_progress",conclusion:null,completed_at:null});
 const pending=make(141429848961,alias,{status:"in_progress",conclusion:null,completed_at:null,started_at:"2026-11-29T17:26:08Z"});
 const preview=make(141430156425,alias,{details_url:root+"previews/photos-restore-photo-validation-workflow-2026112/builds/"+alias,started_at:"2026-11-29T17:27:13Z",completed_at:"2026-11-29T17:27:13Z"});
 const classify=(...rows)=>classifyProductionWorkersBuild(reply(...rows),sha);
 assert.deepEqual(productionWorkersBuilds([preview,pending,prod,old],sha),[prod]);
 assert.deepEqual(classify(preview,pending,prod,old),{status:"ready",checkId:prod.id});
 assert.equal(classify(preview,pending).status,"pending");
 assert.equal(classify(preview).status,"pending");
 assert.equal(classify(prod,pending).status,"pending");
 for(const change of [{external_id:good},{head_sha:other},{check_suite:{id:99}},{app:{id:1,slug:"cloudflare-workers-and-pages"}},{id:pending.id-1},{completed_at:"2026-11-29T17:25:00Z"},{details_url:root.replace("42935faed946fdb2a2171156eaa7c221","aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")+"previews/other/builds/"+alias},{conclusion:"failure"}]){
  assert.equal(classify(prod,pending,{...preview,...change}).status,"pending");
 }
 const realFailed={...pending,id:pending.id+1,status:"completed",conclusion:"failure",completed_at:"2026-11-29T17:27:00Z"};
 assert.equal(classify(prod,pending,realFailed,preview).status,"failed");
});
test("production lookup uses provider-filtered complete pagination",async()=>{
 const {readWorkersBuild}=await import("../scripts/workers-build-readiness.mjs");
 const uuid="5d0cb8c5-8bb6-45c5-99e0-a20c9f7e3001";
 const real=check({app:{id:85455,slug:"cloudflare-workers-and-pages"},details_url:"https://dash.cloudflare.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/workers/services/view/tractorvs-site/production/builds/"+uuid,completed_at:"2026-11-29T17:22:13Z"});
 let calls=0;
 const result=await readWorkersBuild({sha,token:"test",production:true,fetchFn:async url=>{
  const q=new URL(url).searchParams;assert.equal(q.get("filter"),"all");assert.equal(q.get("app_id"),"85455");assert.equal(q.get("check_name"),"Workers Builds: tractorvs-site");
  calls++;return new Response(JSON.stringify(reply(...(calls===1?[]:[real]))),{headers:{"content-type":"application/json",...(calls===1?{link:'<https://api.github.com/next>; rel="next"'}:{})}});
 }});
 assert.equal(result.status,"ready");assert.equal(calls,2);
 await assert.rejects(readWorkersBuild({sha,token:"test",production:true,fetchFn:async()=>new Response(JSON.stringify(reply()),{headers:{link:'<https://api.github.com/next>; rel="next"'}})}),/pagination limit/);
});
