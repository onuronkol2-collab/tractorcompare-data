import test from "node:test";
import assert from "node:assert/strict";
import {summarizeThroughput} from "../scripts/ci-throughput-report.mjs";
const sha="a".repeat(40);
const from="2026-12-03T16:00:00Z",to="2026-12-03T16:01:00Z";
const run=(id,overrides={})=>({id,name:"CI",event:"pull_request",head_sha:sha,status:"completed",conclusion:"success",created_at:from,updated_at:to,...overrides});
test("same workflow, event and exact SHA repetitions are identifiable without claiming waste",()=>{
 const result=summarizeThroughput({workflow_runs:[run(1),run(2,{conclusion:"cancelled"}),run(3,{event:"push"}),run(4,{head_sha:"b".repeat(40)}),run(5,{name:"other"}),run(6,{head_sha:"invalid"}),run(7,{status:"queued",conclusion:null})]});
 assert.equal(result.runs,7);
 assert.equal(result.outcomes.cancelled,1);
 assert.equal(result.outcomes.queued,1);
 assert.equal(result.repeatedExactHead.length,1);
 assert.deepEqual(result.repeatedExactHead[0].ids,[1,2,7]);
 assert.equal(result.overall.successful,5);
 assert.equal(result.overall.wall.medianMs,60000);
 assert.match(result.caveats[0],/may be legitimate/);
});
test("only real successful step durations count, missing or inverted timestamps excluded",()=>{
 const job={name:"browser",conclusion:"success",steps:[
  {name:"build",conclusion:"success",started_at:from,completed_at:to},
  {name:"build",conclusion:"success",started_at:from},
  {name:"build",conclusion:"success",started_at:to,completed_at:from},
  {name:"build",conclusion:"failure",started_at:from,completed_at:to}
 ]};
 const result=summarizeThroughput([run(1,{jobs:[job]}),run(2,{conclusion:"failure",jobs:[job]}),run(3,{jobs:[{...job,conclusion:"failure"}]})]);
 assert.deepEqual(result.successfulSteps,[{workflow:"CI",event:"pull_request",job:"browser",step:"build",samples:1,medianMs:60000,p95Ms:60000}]);
 assert.equal(result.overall.runner,null);
});
test("empty histories and missing timestamps do not fabricate performance measurements",()=>{
 assert.equal(summarizeThroughput([]).overall.wall,null);
 assert.equal(summarizeThroughput([run(1,{created_at:null,updated_at:null})]).overall.wall,null);
 assert.throws(()=>summarizeThroughput([run(1),run(1)]),/duplicate/);
 assert.throws(()=>summarizeThroughput({}),/Invalid run history/);
});
