import test from "node:test";
import assert from "node:assert/strict";
import {readMachines,validMachine,serviceRemaining,replaceMachine,MAX_MACHINES,machineSnapshotMatches} from "../src/lib/machinery.mjs";
import {estimatedFuelCost} from "../src/lib/field-log.mjs";
const m={id:"a",name:"Synthetic tractor",meter:100,target:150};
test("manual meters and service targets",()=>{
 assert.ok(validMachine(m));assert.equal(serviceRemaining(m),50);assert.equal(serviceRemaining({...m,meter:151}),-1);assert.equal(serviceRemaining({...m,target:null}),null);
 for(const patch of [{meter:-1},{target:Infinity},{name:" "},{name:"a\nb"},{id:"<x>"}])assert.equal(validMachine({...m,...patch}),false);
});
test("registry preserves invalid storage and bounds",()=>{
 assert.deepEqual(readMachines(null),[]);assert.deepEqual(readMachines(JSON.stringify([m])),[m]);assert.throws(()=>readMachines("{"));assert.throws(()=>readMachines(JSON.stringify([m,m])));
 assert.deepEqual(replaceMachine([m],{...m,meter:110}),[{...m,meter:110}]);
 assert.throws(()=>replaceMachine(Array.from({length:MAX_MACHINES},(_,i)=>({...m,id:String(i)})),m));
});
test("recorded fuel scenario has no fabricated price and uses weighted area",()=>{
 const j={id:"a",date:"2026-01-01",kind:"seed",area:2,fuel:12,hours:1};
 const rows=[j,{...j,id:"b",area:8,fuel:48}, {...j,id:"c",fuel:-1}];
 assert.deepEqual(estimatedFuelCost(rows,2),{total:120,perHa:12});
 assert.deepEqual(estimatedFuelCost(rows,0),{total:0,perHa:0});
 for(const price of [NaN,-1,Infinity,1e10])assert.equal(estimatedFuelCost(rows,price),null);
 assert.equal(estimatedFuelCost([],2),null);
});

test("stale machine edit and deletion snapshots reject changed or missing records",()=>{
 const other={...m,id:"other"};
 assert.equal(machineSnapshotMatches([m,other],{...m}),true);
 assert.equal(machineSnapshotMatches([m,{...other,meter:200}],m),true);
 for(const patch of [{name:"Different machine"},{meter:101},{target:null},{target:151}]){
  assert.equal(machineSnapshotMatches([{...m,...patch}],m),false);
 }
 assert.equal(machineSnapshotMatches([other],m),false);
 assert.equal(machineSnapshotMatches([m],null),false);
 assert.equal(machineSnapshotMatches([m],{...m,meter:NaN}),false);
});
