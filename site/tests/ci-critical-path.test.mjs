import test from "node:test";
import assert from "node:assert/strict";
import {analyzeCriticalEnvelope} from "../scripts/ci-critical-path.mjs";
const headSha="a".repeat(40);
const at=s=>new Date(Date.UTC(2026,11,3,0,0,s)).toISOString();
const job=(id,run_id,start,end)=>({id,run_id,name:"job "+id,status:"completed",conclusion:"success",started_at:at(start),completed_at:at(end),steps:[{name:"work",conclusion:"success",started_at:at(start),completed_at:at(end)}]});
const run=(id,path,start,end,jobs)=>({id,path,head_sha:headSha,run_attempt:1,status:"completed",conclusion:"success",created_at:at(0),run_started_at:at(start),updated_at:at(end),jobs});
const input=()=>({headSha,expectedWorkflows:["a.yml","b.yml"],runs:[run(1,"a.yml",1,10,[job(1,1,2,8),job(2,1,4,10)]),run(2,"b.yml",1,7,[job(3,2,1,6),{id:4,run_id:2,name:"conditional",status:"completed",conclusion:"skipped"}])]});
test("overlapping jobs are not added to wall time and skipped is not executed",()=>{
 const r=analyzeCriticalEnvelope(input());
 assert.equal(r.wallMs,10000);assert.equal(r.runnerMs,17000);assert.equal(r.runnerBusyUnionMs,9000);assert.equal(r.noRecordedSuccessfulJobMs,1000);assert.equal(r.peakObservedSuccessfulJobs,3);assert.equal(r.lastFinishingWorkflow,"a.yml");assert.equal(r.otherWorkflowEnvelopeMs,7000);assert.equal(r.advisoryOnly,true);assert.equal(r.workflows[1].jobs[1].skipped,true);
});
test("rejects missing, duplicate, wrong SHA, incomplete, missing timestamps or failed jobs",()=>{
 for(const change of [
  x=>x.runs.pop(),x=>x.runs[1].path="a.yml",x=>x.runs[1].head_sha="b".repeat(40),
  x=>x.runs[0].status="in_progress",x=>x.runs[0].jobs[0].conclusion="failure",
  x=>delete x.runs[0].jobs[0].started_at,x=>x.runs[0].jobs[0].run_id=99,
  x=>x.runs[0].jobs[0].steps[0].completed_at=at(11),x=>x.runs[0].jobs[1].id=1,
  x=>x.runs[0].jobs.forEach(j=>j.conclusion="skipped")
 ]){const x=input();change(x);assert.throws(()=>analyzeCriticalEnvelope(x))}
});
test("adjacent and zero-duration jobs do not inflate concurrency",()=>{
 const x=input();x.runs[0].jobs=[job(1,1,2,4),job(2,1,4,6),job(5,1,4,4)];x.runs[1].jobs=[job(3,2,6,7)];
 const r=analyzeCriticalEnvelope(x);assert.equal(r.peakObservedSuccessfulJobs,1);assert.equal(r.runnerBusyUnionMs,5000);
});
