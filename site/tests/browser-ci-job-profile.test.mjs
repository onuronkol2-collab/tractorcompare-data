import test from "node:test";
import assert from "node:assert/strict";
import {profileBrowserJobs} from "../scripts/browser-ci-job-profile.mjs";
const head="a".repeat(40);
const at=s=>new Date(Date.UTC(2026,11,3,0,0,s)).toISOString();
const phases=["Install production build dependencies from lockfile","Install pinned test-only tools without modifying repository lockfile","Install only the required engine","Build inert local TractorVS pages","Execute complete project smoke and axe accessibility baseline"];
const names=["chromium, chromium, 1/1, chromium","firefox, firefox, 1/1, firefox","webkit, webkit, 1/2, webkit-shard-1","webkit, webkit, 2/2, webkit-shard-2","mobile-chromium, chromium, 1/1, mobile-chromium"];
const step=(name,a,b)=>({name,status:"completed",conclusion:"success",started_at:at(a),completed_at:at(b)});
const common={run_id:7,run_attempt:1,head_sha:head,status:"completed",conclusion:"success",created_at:at(1)};
const input=()=>{
 const jobs=names.map((name,i)=>{
  const installEnd=i===3?55:8,testEnd=installEnd+(i===3?4:20);
  return {...common,id:i+1,name:"browser-projects ("+name+")",started_at:at(2),completed_at:at(testEnd+1),steps:[step(phases[0],2,3),step(phases[1],3,4),step(phases[2],4,installEnd),step(phases[3],installEnd,installEnd+1),step(phases[4],installEnd+1,testEnd)]};
 });
 jobs.push({...common,id:6,name:"browser-smoke",created_at:at(60),started_at:at(61),completed_at:at(63),steps:[step("Require success of all four projects including both WebKit shards",61,62)]});
 return {run:{id:7,head_sha:head,path:".github/workflows/playwright-accessibility.yml",event:"pull_request",run_attempt:1,status:"completed",conclusion:"success",created_at:at(0),updated_at:at(64)},jobs};
};
test("detects an installation outlier separately from test execution and pre-start time",()=>{
 const r=profileBrowserJobs(input()),slow=r.shards[3];assert.equal(r.wallMs,64000);assert.equal(slow.installMs,51000);assert.equal(slow.testMs,3000);assert.equal(slow.preStartMs,1000);assert.equal(r.installDominatesLastShard,true);assert.match(r.lastFinishingShard,/webkit, webkit, 2\/2/);assert.notEqual(r.slowestExecutionShard,r.slowestInstallShard);assert.equal(r.advisoryOnly,true);
});
test("does not turn incomplete, wrong attempt, wrong head, skipped or impossible data into a successful profile",()=>{
 for(const edit of [x=>x.jobs.pop(),x=>x.jobs[0].head_sha="b".repeat(40),x=>x.jobs[0].run_attempt=2,x=>x.jobs[0].id=x.jobs[1].id,x=>x.jobs[0].name=x.jobs[1].name,x=>x.jobs[0].steps[2].conclusion="skipped",x=>x.jobs[0].steps[2].started_at=at(1),x=>x.jobs[0].steps[3].started_at=at(5),x=>x.jobs[5].started_at=at(50),x=>x.run.conclusion="failure"]){const x=input();edit(x);assert.throws(()=>profileBrowserJobs(x))}
});
