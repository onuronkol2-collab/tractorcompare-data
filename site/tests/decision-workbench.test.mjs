import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {reviewFacts,sameMeasure,screenModels,readDecisions,decisionExport,mergeDecisionFile,evidenceChanges} from "../src/lib/decision-workbench.mjs";
const f={key:"rear_lift_capacity",unit:"kg",context:"Measured at link ends",rpm:null,value:1000,url:"https://example.com/spec"};
const row={id:"a",slug:"model-a",recordedAt:"2026-12-01T12:00:00.000Z",checked:["identity"],facts:[f]};
test("only exact documented measures and sources qualify; conflicts fail closed",()=>{assert.equal(sameMeasure(f,{...f,context:"Different point"}),false);assert.deepEqual(reviewFacts([{...f,url:"javascript:alert(1)"}]),[]);assert.deepEqual(reviewFacts([f,{...f,value:1100}]),[]);const models=[{slug:"model-a",name:"A",facts:[f]},{slug:"model-b",name:"B",facts:[{...f,value:1250}]},{slug:"model-c",name:"C",facts:[{...f,context:"Different point",value:2000}]},{slug:"model-d",name:"D",facts:[]}];assert.deepEqual(screenModels(models,f,1000,"model-a").map(x=>x.slug),["model-b"]);assert.throws(()=>screenModels(models,f,-1));});
test("decision files merge without overwriting conflicts or leaking arbitrary fields",()=>{assert.deepEqual(readDecisions(JSON.stringify([{...row,private:"secret"}])),[row]);const raw=decisionExport([row]);assert.deepEqual(mergeDecisionFile(raw,[row]),[row]);assert.throws(()=>mergeDecisionFile(raw,[{...row,checked:[]} ]));assert.throws(()=>readDecisions(JSON.stringify([row,row])));assert.throws(()=>readDecisions(JSON.stringify(Array.from({length:51},(_,i)=>({...row,id:String(i)})))));assert.throws(()=>mergeDecisionFile('{"format":"other","version":1,"records":[]}',[]))});
test("recorded snapshots distinguish new, missing and changed values",()=>{assert.equal(evidenceChanges([f],[{...f,value:2000}])[0].kind,"changed");assert.equal(evidenceChanges([f],[])[0].kind,"removed");assert.equal(evidenceChanges([],[f])[0].kind,"added");assert.deepEqual(evidenceChanges([f],[f]),[])});
test("ten locales have complete workbench and anonymous card text",()=>{for(const [name,length] of [["decision-workbench-copy",27],["work-card-copy",11]]){const copy=JSON.parse(readFileSync(new URL("../src/lib/"+name+".json",import.meta.url)));assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());for(const row of Object.values(copy)){assert.equal(row.length,length);assert.ok(row.every(v=>typeof v==="string"&&v.trim()))}}});

test("portable decision envelope preserves the existing bounded UTF-8 record array",async()=>{
 const {MAX_FILE,MAX_DECISION_ROWS_BYTES,validDecision}=await import("../src/lib/decision-workbench.mjs");
 const encoder=new TextEncoder();
 assert.equal(MAX_DECISION_ROWS_BYTES,262144);
 assert.equal(MAX_FILE,MAX_DECISION_ROWS_BYTES+encoder.encode(decisionExport([])).length-2);
 const keys=["pto_power_hp","rear_pto_power_hp","hydraulic_service_flow_standard_lpm","hydraulic_main_flow","hydraulic_implement_flow","rear_lift_capacity","rear_lift_capacity_kg","rear_hitch_lift_capacity_kg"];
 const facts=keys.map((key,i)=>({...f,key,unit:i<2?"hp":i<5?"l/min":"kg",context:"界".repeat(400),url:"https://example.com/spec/"+i}));
 const rows=[];
 for(let i=0;i<50;i++){
  const next=[...rows,{...row,id:String(i),facts}];
  if(encoder.encode(JSON.stringify(next)).length>MAX_DECISION_ROWS_BYTES)break;
  rows.push(next.at(-1));
 }
 assert.ok(rows.length>0);
 const raw=decisionExport(rows);
 assert.deepEqual(mergeDecisionFile(raw,[]),readDecisions(JSON.stringify(rows)));
 assert.throws(()=>readDecisions(" ".repeat(MAX_DECISION_ROWS_BYTES)+"[]"));
 assert.throws(()=>mergeDecisionFile(" ".repeat(MAX_FILE)+"{}",[]));
 assert.equal(validDecision({...row,checked:Array(1)}),false);
});
test("obsolete file errors cannot replace newer import status",()=>{
 const source=readFileSync(new URL("../src/lib/decision-workbench-client.mjs",import.meta.url),"utf8");
 assert.match(source,/catch\{if\(ticket===revision\)status.textContent=c\[14\]\}/);
 assert.match(source,/finally\{if\(ticket===revision\)file.value=""\}/);
 assert.match(source,/ticket!==revision\|\|!load\(\)\|\|JSON.stringify\(rows\)!==original/);
});
