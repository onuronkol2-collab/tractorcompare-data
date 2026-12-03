import test from "node:test";
import assert from "node:assert/strict";
import {validJob,readJobs,totals,csv,MAX_JOBS} from "../src/lib/field-log.mjs";
const job={id:"a",date:"2026-12-01",kind:"plough",area:2,fuel:10,hours:1};
test("real job limits and invalid dates",()=>{assert.ok(validJob(job));for(const patch of [{date:"2026-02-30"},{area:0},{fuel:-1},{hours:0},{kind:"=CMD()"},{fuel:Infinity},{id:"<script>"}])assert.equal(validJob({...job,...patch}),false)});
test("weighted field rate and empty totals",()=>{assert.deepEqual(totals([job,{...job,area:8,fuel:80,hours:3}]),{area:10,fuel:90,hours:4,rate:9,capacity:2.5});assert.equal(totals([]).rate,null)});
test("corrupt, oversized and duplicate storage",()=>{assert.deepEqual(readJobs("{"),[]);assert.equal(readJobs(JSON.stringify([job,job,{...job,id:"b",area:0}])).length,1);assert.equal(readJobs(JSON.stringify(Array.from({length:MAX_JOBS+1},(_,i)=>({...job,id:String(i)})))).length,MAX_JOBS)});
test("CSV exports only validated numeric fields",()=>{assert.equal(csv([job,{...job,kind:"=CMD()"}]),"date,operation,area_ha,diesel_l,hours\r\n2026-12-01,plough,2,10,1")});

import {seasonYears,seasonJobs,operationTotals} from "../src/lib/field-log.mjs";
test("calendar-year filters and operation-specific weighted totals",()=>{
 const prior={...job,id:"b",date:"2025-12-31",area:8,fuel:80,hours:4};
 const seed={...job,id:"c",kind:"seed",area:3,fuel:12,hours:2};
 const invalid={...job,id:"d",date:"2027-02-30"};
 const rows=[job,prior,seed,invalid];
 assert.deepEqual(seasonYears(rows),["2026","2025"]);
 assert.deepEqual(seasonJobs(rows,"2026"),[job,seed]);
 assert.equal(seasonJobs(rows,"").length,3);
 assert.deepEqual(operationTotals(rows).map(x=>[x.kind,x.count,x.rate]),[["plough",2,9],["seed",1,4]]);
});

import {readJobsStrict} from "../src/lib/field-log.mjs";
test("interactive writes preserve damaged field records rather than replacing them",()=>{
 assert.deepEqual(readJobsStrict(null),[]);
 assert.deepEqual(readJobsStrict(JSON.stringify([job])),[job]);
 for(const raw of ["{",JSON.stringify([job,job]),JSON.stringify([{...job,fuel:-1}]),JSON.stringify(Array.from({length:MAX_JOBS+1},(_,i)=>({...job,id:String(i)})))])assert.throws(()=>readJobsStrict(raw));
});

import {machineOperationTotals} from "../src/lib/field-log.mjs";
test("machine and operation breakdown uses weighted totals and retains unassigned and removed-machine records",()=>{
 const rows=[{...job,machineId:"m1"},{...job,id:"b",machineId:"m1",area:8,fuel:80,hours:3},{...job,id:"c",machineId:"m1",kind:"seed"},{...job,id:"d"},{...job,id:"e",machineId:"m2"},{...job,id:"f",area:0}];
 const result=machineOperationTotals(rows);
 assert.equal(result.length,4);assert.deepEqual(result.find(x=>x.machineId==="m1"&&x.kind==="plough"),{machineId:"m1",kind:"plough",count:2,area:10,fuel:90,hours:4,rate:9,capacity:2.5});
 assert.equal(result.find(x=>x.machineId===null).count,1);assert.deepEqual(machineOperationTotals([]),[]);
});

import {filterOperation,jobSnapshotMatches,updateFieldJob,filterJobs} from "../src/lib/field-log.mjs";
import {readFileSync} from "node:fs";
test("in-place job edits retain identity, machine and unrelated rows",()=>{
 const a={...job,machineId:"removed"},b={...job,id:"b",kind:"seed",area:8,fuel:32};
 const rows=updateFieldJob([a,b],a,{...a,area:4,fuel:20});
 assert.deepEqual(rows,[{...a,area:4,fuel:20},b]);
 assert.equal(jobSnapshotMatches(rows,a),false);
 assert.throws(()=>updateFieldJob(rows,a,a));
 assert.throws(()=>updateFieldJob([b],a,a));
 assert.throws(()=>updateFieldJob([a,b],a,{...a,hours:0}));
 assert.equal(totals(filterOperation(filterJobs(rows,"2026","id:removed"),"plough")).rate,5);
 assert.deepEqual(filterOperation(rows,"seed"),[b]);
 assert.throws(()=>filterOperation(rows,"invalid"));
});
test("field edit controls have complete localized copy",()=>{
 const copy=JSON.parse(readFileSync(new URL("../src/lib/field-log-edit-copy.json",import.meta.url)));
 assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());
 for(const row of Object.values(copy)){assert.equal(row.length,6);assert.ok(row.every(v=>typeof v==="string"&&v.trim()))}
});


test("operation summaries retain weighted results and fixed ordering at the record limit",()=>{
 const kinds=["plough","harrow","seed","other"];
 const rows=Array.from({length:MAX_JOBS},(_,i)=>({...job,id:String(i),kind:kinds[i%4],area:i%9+1,fuel:i%11,hours:i%3+1}));
 rows[0]={...rows[0],area:0};rows[1]={...rows[1],date:"2026-02-30"};
 const expected=kinds.map(kind=>{const valid=rows.filter(j=>validJob(j)&&j.kind===kind);return {kind,...totals(valid),count:valid.length};}).filter(x=>x.count>0);
 assert.deepEqual(operationTotals(rows),expected);assert.deepEqual(operationTotals([]),[]);
 assert.equal(operationTotals(rows).reduce((sum,row)=>sum+row.count,0),MAX_JOBS-2);
});
