import test from "node:test";
import assert from "node:assert/strict";
import {createBackup,parseBackup,planMerge,restorePreviewCurrent,SECTIONS} from "../src/lib/farm-backup.mjs";
import {filterJobs,readJobsStrict,csv} from "../src/lib/field-log.mjs";
const job={id:"a",date:"2026-12-01",kind:"seed",area:2,fuel:15,hours:1,machineId:"m1"};
const machine={id:"m1",name:"Synthetic tractor",meter:100,target:150};
test("four-section backup round trip excludes unrelated keys",()=>{
 const data=new Map([[SECTIONS.field.key,JSON.stringify([job])],[SECTIONS.machines.key,JSON.stringify([machine])],["private-other-key","SECRET"]]);
 const backup=createBackup({getItem:k=>data.get(k)??null});
 assert.equal(JSON.stringify(backup).includes("SECRET"),false);
 assert.deepEqual(parseBackup(JSON.stringify(backup)),{field:[job],machines:[machine],planner:[],accounts:[]});
 assert.throws(()=>parseBackup(JSON.stringify({...backup,version:2})));
 assert.throws(()=>parseBackup(JSON.stringify({...backup,sections:{...backup.sections,field:[job,job]}})));
});
test("restore is additive, idempotent and rejects conflicts or oversized results",()=>{
 const b={...job,id:"b"};
 assert.deepEqual(planMerge("field",[job],[job,b]),{added:1,identical:1,merged:[job,b]});
 assert.throws(()=>planMerge("field",[job],[{...job,fuel:16}]));
 assert.throws(()=>planMerge("__proto__",[],[]));
 const full=Array.from({length:500},(_,i)=>({...job,id:String(i)}));
 assert.throws(()=>planMerge("field",full,[job]));
});
test("machine and year filters preserve older records and optional machine IDs",()=>{
 const b={...job,id:"b",date:"2025-01-01",machineId:"m2"},c={id:"c",date:job.date,kind:job.kind,area:job.area,fuel:job.fuel,hours:job.hours};
 assert.deepEqual(readJobsStrict(JSON.stringify([job,b,c])),[job,b,c]);
 assert.deepEqual(filterJobs([job,b,c],"2026","id:m1"),[job]);
 assert.deepEqual(filterJobs([job,b,c],"2026","unassigned"),[c]);
 assert.deepEqual(filterJobs([job,b,c],"","id:m2"),[b]);
 assert.match(csv([job]),/machine_id\r\n.*m1$/);
 assert.match(csv([{...job,machineId:"-x"}]),/,'-x$/);
 assert.doesNotMatch(csv([c]),/machine_id/);
});

test("backup byte bound and exact top-level shape",()=>{
 const b=createBackup({getItem:()=>null});
 assert.throws(()=>parseBackup(JSON.stringify({...b,extra:"unexpected"})));
 assert.throws(()=>parseBackup("界".repeat(700000)));
});
test("malformed machine filters fail closed",()=>{assert.deepEqual(filterJobs([job],"","xx:m1"),[])});

test("backup preview becomes stale only when its selected section changes",()=>{
 const map=new Map(),storage={getItem:key=>map.get(key)??null};
 assert.equal(restorePreviewCurrent(storage,"field",null),true);
 map.set(SECTIONS.accounts.key,"[]");
 assert.equal(restorePreviewCurrent(storage,"field",null),true);
 map.set(SECTIONS.field.key,"[]");
 assert.equal(restorePreviewCurrent(storage,"field",null),false);
 assert.equal(restorePreviewCurrent(storage,"field","[]"),true);
 const raw=JSON.stringify([job]);map.set(SECTIONS.field.key,raw);
 assert.equal(restorePreviewCurrent(storage,"field","[]"),false);
 assert.equal(restorePreviewCurrent(storage,"field",raw),true);
 map.delete(SECTIONS.field.key);
 assert.equal(restorePreviewCurrent(storage,"field",raw),false);
 assert.equal(restorePreviewCurrent(storage,"__proto__",null),false);
});
