import test from "node:test";import assert from "node:assert/strict";
import {machineWorkContext,machineServiceScenario} from "../src/lib/machine-work-context.mjs";
import {monthlyFieldSummary,monthlyFieldCsv} from "../src/lib/field-log.mjs";
const machine={id:"a",name:"A",meter:100,target:150},job={id:"j1",date:"2026-11-01",kind:"plough",area:2,fuel:12,hours:3,machineId:"a"},task={id:"t1",kind:"maintenance",title:"QA check",due:"2026-12-10",done:false,machineId:"a"};
test("machine context uses exact links and keeps damaged sections independent",()=>{
 const jobs=[job,{...job,id:"j2",machineId:"b"},{...job,id:"j3",machineId:undefined}],planner=[task,{...task,id:"t2",due:"2026-12-01"},{...task,id:"t3",done:true},{...task,id:"t4",kind:"task"},{...task,id:"t5",machineId:"b"}];
 const result=machineWorkContext(machine,jobs,planner);
 assert.equal(result.work.count,1);assert.equal(result.work.hours,3);assert.equal(result.maintenance.count,2);assert.equal(result.maintenance.next.id,"t2");
 assert.equal(machineWorkContext(machine,null,planner).work,null);assert.equal(machineWorkContext(machine,jobs,null).maintenance,null);
 assert.equal(machineWorkContext(machine,[],[]).work.count,0);assert.equal(machineWorkContext(machine,[],[]).maintenance.next,null);
 assert.throws(()=>machineWorkContext(machine,[job,job],planner));
});
test("service scenario preserves manual meter, rejects invalid additions and does not invent unknown target",()=>{
 assert.deepEqual(machineServiceScenario(machine,60),{projectedMeter:160,remainingNow:50,remainingAfter:-10});
 assert.equal(machine.meter,100);assert.equal(machineServiceScenario(machine,50).remainingAfter,0);
 assert.equal(machineServiceScenario({...machine,target:null},10).remainingAfter,null);
 for(const n of [-1,Infinity,"10",8761,NaN])assert.throws(()=>machineServiceScenario(machine,n));
 assert.throws(()=>machineServiceScenario({...machine,meter:999999},2));
});
test("monthly summary uses weighted totals and only the selected records",()=>{
 const a=[job,{...job,id:"j2",date:"2026-11-02",area:4,fuel:8,hours:1},{...job,id:"j3",date:"2026-12-01",fuel:0}];
 const result=monthlyFieldSummary(a);
 assert.deepEqual(result.map(r=>r.month),["2026-12","2026-11"]);
 assert.deepEqual(result[1],{month:"2026-11",count:2,area:6,fuel:20,hours:4,rate:20/6,capacity:1.5,perHour:5});
 assert.equal(result[0].rate,0);assert.ok(!monthlyFieldCsv(a.slice(0,2)).includes("2026-12"));assert.throws(()=>monthlyFieldSummary([job,job]));
});
