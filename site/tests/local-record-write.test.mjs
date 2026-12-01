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

test("permissive or unstable canonical readers cannot silently lose local records",()=>{
 const f=fixture(null);
 const dropping=raw=>JSON.parse(raw).slice(0,1);
 assert.throws(()=>commitLocalRows(f.storage,key,null,[row,{...row,id:"b"}],dropping),/lost records/);
 const unstable=raw=>JSON.parse(raw).map(r=>({...r,meter:r.meter+1}));
 assert.throws(()=>commitLocalRows(f.storage,key,null,[row],unstable),/unstable storage serialization/);
 assert.equal(f.writes(),0);
 assert.equal(f.value(),null);
});
test("unverified post-write state is not reported as saved or rolled back",()=>{
 let stored=null,writes=0;
 const concurrent=JSON.stringify([{...row,id:"other"}]);
 const storage={getItem:()=>stored,setItem:()=>{writes++;stored=concurrent}};
 assert.throws(()=>commitLocalRows(storage,key,null,[row],readMachines),/could not be verified/);
 assert.equal(writes,1);
 assert.equal(stored,concurrent);
});
test("post-write read exceptions must not retry or restore a stale snapshot",()=>{
 let reads=0,writes=0,stored=null;
 const storage={getItem:()=>{if(++reads>1)throw Error("read unavailable");return stored},setItem:(k,v)=>{assert.equal(k,key);writes++;stored=v}};
 assert.throws(()=>commitLocalRows(storage,key,null,[row],readMachines),/read unavailable/);
 assert.equal(writes,1);
 assert.deepEqual(readMachines(stored),[row]);
});
