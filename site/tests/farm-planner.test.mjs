import test from "node:test";
import assert from "node:assert/strict";
import {validDate,validEntry,readEntries,group,orderedEntries,localDate,LIMIT} from "../src/lib/farm-planner.mjs";
import {readFileSync} from "node:fs";
const e={id:"a",kind:"maintenance",title:"Oil service per manual",due:"2026-12-01",done:false};
test("valid dates and bounded text",()=>{
 assert.ok(validDate("2024-02-29"));assert.equal(validDate("2026-02-29"),false);
 assert.ok(validEntry(e));for(const p of [{title:" "},{title:"x".repeat(121)},{title:"x\n"},{kind:"unknown"},{due:"2101-01-01"},{done:"false"}])assert.equal(validEntry({...e,...p}),false);
 assert.equal(localDate(new Date(2026,11,1,23)),e.due);
});
test("strict local data validation does not silently discard corrupt records",()=>{
 assert.deepEqual(readEntries(null),[]);assert.deepEqual(readEntries(JSON.stringify([e])),[e]);
 for(const a of [[e,e],[{...e,title:""}],Array.from({length:LIMIT+1},(_,i)=>({...e,id:String(i)}))])assert.throws(()=>readEntries(JSON.stringify(a)));
 assert.throws(()=>readEntries("{"));
});
test("completion takes precedence and due dates use the supplied local date",()=>{
 assert.equal(group(e,"2026-12-01"),"today");assert.equal(group(e,"2026-12-02"),"overdue");assert.equal(group(e,"2026-11-30"),"upcoming");assert.equal(group({...e,done:true},"2026-12-02"),"completed");
 const rows=[{...e,id:"d",done:true},{...e,id:"b",due:"2026-12-02"},e,{...e,id:"c",due:"2026-11-30"}];
 assert.deepEqual(orderedEntries(rows,e.due).map(x=>x.id),["c","a","b","d"]);assert.equal(rows[0].id,"d");
});
test("ten complete planner locales",()=>{
 const c=JSON.parse(readFileSync(new URL("../src/lib/farm-planner-copy.json",import.meta.url)));
 assert.deepEqual(Object.keys(c).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());
 for(const values of Object.values(c)){assert.equal(values.length,21);assert.ok(values.every(x=>typeof x==="string"&&x.trim()))}
});
