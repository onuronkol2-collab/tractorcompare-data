import test from "node:test";
import assert from "node:assert/strict";
import {loadAdvisoryRuns} from "../../scripts/tractorvs-readiness-run-loader.mjs";
test("read-only run lookups use bounded parallel batches and preserve order",async()=>{
 const ids=[9,4,6,1,5,2,3,7,8],cache=new Map([[6,{id:6,status:"completed"}]]);
 let active=0,peak=0,seen=[];
 const result=await loadAdvisoryRuns(ids,cache,async id=>{
  active++;peak=Math.max(peak,active);seen.push(id);
  await Promise.resolve();active--;return {id,status:"completed"};
 });
 assert.equal(peak,4);assert.equal(seen.length,8);assert.ok(!seen.includes(6));
 assert.deepEqual(result.map(r=>r.id),ids);
});
test("pending runs are refreshed; terminal errors and wrong identities fail closed",async()=>{
 const cache=new Map([[1,{id:1,status:"in_progress"}],[2,{id:2,status:"completed"}]]);
 const rows=await loadAdvisoryRuns([1,2],cache,async id=>({id,status:"completed"}));
 assert.equal(rows[0].status,"completed");
 await assert.rejects(loadAdvisoryRuns([3],cache,async()=>({id:4})),/mismatch/);
 await assert.rejects(loadAdvisoryRuns([3],cache,async()=>{throw Error("API unavailable")}),/API unavailable/);
 await assert.rejects(loadAdvisoryRuns([1,1],cache,async()=>{}),/inventory/);
 await assert.rejects(loadAdvisoryRuns([0],cache,async()=>{}),/inventory/);
});
