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
 for(const values of Object.values(c)){assert.equal(values.length,29);assert.ok(values.every(x=>typeof x==="string"&&x.trim()))}
});

import {plannerYears,seasonPlan,planCounts} from "../src/lib/farm-planner.mjs";
test("season planner filters year and type and separates completed and overdue",()=>{
 const task={...e,id:"b",kind:"task",due:"2027-01-01"},done={...e,id:"c",done:true};const rows=[e,task,done];
 assert.deepEqual(plannerYears(rows),["2027","2026"]);assert.deepEqual(seasonPlan(rows,"2027","task"),[task]);assert.deepEqual(seasonPlan(rows,"2026","task"),[]);assert.deepEqual(planCounts(seasonPlan(rows,"2026","maintenance"),"2026-12-02"),{today:0,overdue:1,upcoming:0,completed:1});assert.throws(()=>seasonPlan(rows,"202x"));assert.throws(()=>seasonPlan(rows,"","unknown"));
});
test("ten complete seasonal improvement locales",()=>{const copy=JSON.parse(readFileSync(new URL("../src/lib/farm-season-copy.json",import.meta.url)));assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());for(const row of Object.values(copy)){assert.equal(row.length,4);assert.ok(row.every(x=>typeof x==="string"&&x.trim()))}});

test("linked maintenance records keep exact machine IDs through storage and filtering",()=>{
 const linked={...e,machineId:"tractor-a"},removed={...e,id:"b",machineId:"removed-a"},rows=[linked,removed,{...e,id:"c"}];assert.deepEqual(readEntries(JSON.stringify(rows)),rows);assert.deepEqual(seasonPlan(rows,"2026","maintenance","id:tractor-a"),[linked]);assert.deepEqual(seasonPlan(rows,"","","unassigned"),[rows[2]]);assert.equal(validEntry({...e,machineId:"<script>"}),false);assert.throws(()=>seasonPlan(rows,"","","bad"));
});

import {plannerSnapshotMatches,updatePlannedEntry,filterPlanStatus} from "../src/lib/farm-planner.mjs";
test("edit retains id, completion and unrelated records; rejects stale or missing originals",()=>{
 const linked={...e,done:true,machineId:"removed-machine"},other={...e,id:"other"};
 const edited=updatePlannedEntry([linked,other],linked,{...linked,title:"New due date",due:"2027-01-01"});
 assert.deepEqual(edited,[{...linked,title:"New due date",due:"2027-01-01"},other]);
 assert.equal(plannerSnapshotMatches([linked,other],{...linked}),true);
 assert.throws(()=>updatePlannedEntry([{...linked,done:false},other],linked,linked));
 assert.throws(()=>updatePlannedEntry([other],linked,linked));
 assert.throws(()=>updatePlannedEntry([linked],linked,{...linked,due:"2026-02-30"}));
});
test("status filter composes with year, machine and kind",()=>{
 const rows=[e,{...e,id:"past",due:"2026-11-30"},{...e,id:"done",done:true},{...e,id:"later",due:"2027-01-01"}];
 assert.deepEqual(filterPlanStatus(seasonPlan(rows,"2026"),e.due,"open").map(r=>r.id),["a","past"]);
 assert.deepEqual(filterPlanStatus(rows,e.due,"overdue").map(r=>r.id),["past"]);
 assert.deepEqual(filterPlanStatus(rows,e.due,"completed").map(r=>r.id),["done"]);
 assert.throws(()=>filterPlanStatus(rows,e.due,"invalid"));
});


test("planner validates even a single malformed record and empty invalid-date summaries",()=>{
 for(const rows of [[{...e,due:"2026-02-30"}],Array(1),[null]]){
  assert.throws(()=>orderedEntries(rows,e.due));assert.throws(()=>planCounts(rows,e.due));
 }
 for(const fn of [orderedEntries,planCounts])assert.throws(()=>fn([],"2026-02-30"));
 for(const year of [2026,null,[],{}])assert.throws(()=>seasonPlan([e],year));
 assert.deepEqual(orderedEntries([e],e.due),[e]);
 assert.deepEqual(planCounts([],e.due),{today:0,overdue:0,upcoming:0,completed:0});
});
test("precomputed task ordering retains the original group/date/id contract at capacity",()=>{
 const rows=Array.from({length:LIMIT},(_,i)=>({...e,id:String(i),done:i%5===0,due:["2026-11-30","2026-12-01","2026-12-02"][i%3]}));
 const rank={overdue:0,today:1,upcoming:2,completed:3};
 const expected=rows.slice().sort((a,b)=>rank[group(a,e.due)]-rank[group(b,e.due)]||a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
 assert.deepEqual(orderedEntries(rows,e.due),expected);assert.equal(rows[0].id,"0");
});
