import test from "node:test";
import assert from "node:assert/strict";
import {validJob,readJobs,totals,csv,MAX_JOBS} from "../src/lib/field-log.mjs";
const job={id:"a",date:"2026-12-01",kind:"plough",area:2,fuel:10,hours:1};
test("real job limits and invalid dates",()=>{assert.ok(validJob(job));for(const patch of [{date:"2026-02-30"},{area:0},{fuel:-1},{hours:0},{kind:"=CMD()"},{fuel:Infinity},{id:"<script>"}])assert.equal(validJob({...job,...patch}),false)});
test("weighted field rate and empty totals",()=>{assert.deepEqual(totals([job,{...job,area:8,fuel:80,hours:3}]),{area:10,fuel:90,hours:4,rate:9,capacity:2.5});assert.equal(totals([]).rate,null)});
test("corrupt, oversized and duplicate storage",()=>{assert.deepEqual(readJobs("{"),[]);assert.equal(readJobs(JSON.stringify([job,job,{...job,id:"b",area:0}])).length,1);assert.equal(readJobs(JSON.stringify(Array.from({length:MAX_JOBS+1},(_,i)=>({...job,id:String(i)})))).length,MAX_JOBS)});
test("CSV exports only validated numeric fields",()=>{assert.equal(csv([job,{...job,kind:"=CMD()"}]),"date,operation,area_ha,diesel_l,hours\r\n2026-12-01,plough,2,10,1")});
