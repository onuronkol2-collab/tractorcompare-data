import test from "node:test";
import assert from "node:assert/strict";
import {commitLocalRows,retainFilterValues} from "../src/lib/local-record-write.mjs";
import {readMachines} from "../src/lib/machinery.mjs";
const key="synthetic",row={id:"a",name:"Machine A",meter:100,target:null};
function fixture(raw){let stored=raw,writes=0;return {storage:{getItem:()=>stored,setItem:(k,v)=>{assert.equal(k,key);stored=v;writes++}},value:()=>stored,writes:()=>writes}}
test("canonical validated local write rejects stale storage and distinguishes absent from empty",()=>{
 const f=fixture(null),saved=commitLocalRows(f.storage,key,null,[row],readMachines);
 assert.deepEqual(saved.rows,[row]);assert.equal(f.value(),saved.raw);assert.equal(f.writes(),1);
 assert.equal(commitLocalRows(f.storage,key,null,[],readMachines),null);assert.equal(f.writes(),1);
 const empty=fixture("[]");assert.equal(commitLocalRows(empty.storage,key,null,[row],readMachines),null);
 assert.equal(empty.writes(),0);
});
test("invalid records are never written or implicitly dropped",()=>{
 const f=fixture(JSON.stringify([row]));const raw=f.value();
 assert.throws(()=>commitLocalRows(f.storage,key,raw,[row,row],readMachines));
 assert.throws(()=>commitLocalRows(f.storage,key,raw,[{...row,meter:-1}],readMachines));
 assert.equal(f.value(),raw);assert.equal(f.writes(),0);
});
test("retain the selected scope even after its last matching entry disappears",()=>{
 assert.deepEqual(retainFilterValues(["2026"],"2025"),["2026","2025"]);
 assert.deepEqual(retainFilterValues(["a","b"],"a"),["a","b"]);
 assert.deepEqual(retainFilterValues([],""),[]);
});

test("exact raw changes are rejected even if they normalize to the same rows",()=>{
 const original=JSON.stringify([row]),formatted=JSON.stringify([row],null,2),f=fixture(formatted);
 assert.equal(commitLocalRows(f.storage,key,original,[{...row,meter:101}],readMachines),null);
 assert.equal(f.value(),formatted);assert.equal(f.writes(),0);
});
test("storage exceptions do not trigger a second write",()=>{
 let writes=0;
 const storage={getItem:()=>null,setItem:()=>{writes++;throw Error("quota")}};
 assert.throws(()=>commitLocalRows(storage,key,null,[row],readMachines),/quota/);
 assert.equal(writes,1);
});
