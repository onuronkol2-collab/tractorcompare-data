import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {reviewFacts,sameMeasure,screenModels,screenModelRequirements,unambiguousReviewModels,readDecisions,decisionExport,mergeDecisionFile,evidenceChanges} from "../src/lib/decision-workbench.mjs";
const f={key:"rear_lift_capacity",unit:"kg",context:"Measured at link ends",rpm:null,value:1000,url:"https://example.com/spec"};
const row={id:"a",slug:"model-a",recordedAt:"2026-12-01T12:00:00.000Z",checked:["identity"],facts:[f]};
test("only exact documented measures and sources qualify; conflicts fail closed",()=>{assert.equal(sameMeasure(f,{...f,context:"Different point"}),false);assert.deepEqual(reviewFacts([{...f,url:"javascript:alert(1)"}]),[]);assert.deepEqual(reviewFacts([f,{...f,value:1100}]),[]);const models=[{slug:"model-a",name:"A",facts:[f]},{slug:"model-b",name:"B",facts:[{...f,value:1250}]},{slug:"model-c",name:"C",facts:[{...f,context:"Different point",value:2000}]},{slug:"model-d",name:"D",facts:[]}];assert.deepEqual(screenModels(models,f,1000,"model-a").map(x=>x.slug),["model-b"]);assert.throws(()=>screenModels(models,f,-1));});
test("decision files merge without overwriting conflicts or leaking arbitrary fields",()=>{assert.deepEqual(readDecisions(JSON.stringify([{...row,private:"secret"}])),[row]);const raw=decisionExport([row]);assert.deepEqual(mergeDecisionFile(raw,[row]),[row]);assert.throws(()=>mergeDecisionFile(raw,[{...row,checked:[]} ]));assert.throws(()=>readDecisions(JSON.stringify([row,row])));assert.throws(()=>readDecisions(JSON.stringify(Array.from({length:51},(_,i)=>({...row,id:String(i)})))));assert.throws(()=>mergeDecisionFile('{"format":"other","version":1,"records":[]}',[]))});
test("recorded snapshots distinguish new, missing and changed values",()=>{assert.equal(evidenceChanges([f],[{...f,value:2000}])[0].kind,"changed");assert.equal(evidenceChanges([f],[])[0].kind,"removed");assert.equal(evidenceChanges([],[f])[0].kind,"added");assert.deepEqual(evidenceChanges([f],[f]),[])});
test("ten locales have complete workbench and anonymous card text",()=>{for(const [name,length] of [["decision-workbench-copy",39],["work-card-copy",20]]){const copy=JSON.parse(readFileSync(new URL("../src/lib/"+name+".json",import.meta.url)));assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());for(const row of Object.values(copy)){assert.equal(row.length,length);assert.ok(row.every(v=>typeof v==="string"&&v.trim()))}}});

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
 assert.match(source,/original=storageRaw/);
 assert.match(source,/ticket!==revision\|\|!load\(\)\|\|storageRaw!==original/);
 assert.match(source,/commitLocalRows\(localStorage,DECISION_KEY,storageRaw,next,readDecisions\)/);
});

test("multiple documented requirements intersect exact conditions and separate missing from insufficient",()=>{
 const pto={...f,key:"pto_power_hp",unit:"hp",context:"Rated PTO measurement",rpm:540,value:40};
 const models=[
  {slug:"a",name:"Reference",facts:[f,pto]},
  {slug:"b",name:"Both",facts:[{...f,value:1300},{...pto,value:55}]},
  {slug:"c",name:"Missing",facts:[{...f,value:1900}]},
  {slug:"d",name:"Below",facts:[{...f,value:2000},{...pto,value:44}]},
  {slug:"e",name:"Different",facts:[{...f,value:1500},{...pto,rpm:1000,value:100}]},
  {slug:"g",name:"Conflict",facts:[{...f,value:1300},{...f,value:1400},pto]},
  {slug:"h",name:"First margin",facts:[{...f,value:1250},{...pto,value:60}]}
 ];
 const req=[{reference:f,minimum:1200},{reference:pto,minimum:50}];
 const result=screenModelRequirements(models,req,"a");
 assert.deepEqual(result.matches.map(m=>[m.slug,m.margins]),[["h",[50,10]],["b",[100,5]]]);
 assert.equal(result.missing,3);assert.equal(result.insufficient,1);
 assert.deepEqual(result.matches[0].facts,[models[6].facts[0],models[6].facts[1]]);
 assert.throws(()=>screenModelRequirements(models,[req[0],req[0]]));
 assert.throws(()=>screenModelRequirements(models,Array(1)));
 assert.throws(()=>screenModelRequirements(models,[{reference:f,minimum:NaN}]));
 assert.equal(screenModelRequirements([...models,models[1]],req,"a").matches.some(m=>m.slug==="b"),false);
});

test("historical snapshot checks retain the exact identity, evidence and checklist",async()=>{
 const {decisionSnapshotMatches}=await import("../src/lib/decision-workbench.mjs");
 assert.equal(decisionSnapshotMatches([row],{...row}),true);
 assert.equal(decisionSnapshotMatches([{...row,checked:["history"]}],row),false);
 assert.equal(decisionSnapshotMatches([{...row,facts:[{...f,value:1200}]}],row),false);
 assert.equal(decisionSnapshotMatches([],row),false);
});

test("exact comparison navigation rejects duplicate IDs and noncanonical paths",async()=>{
 const {decisionComparisonHref}=await import("../src/lib/decision-workbench.mjs");
 const a="a1234567-1234-1234-1234-123456789abc",b="b1234567-1234-1234-1234-123456789abc";
 for(const p of ["/compare/","/tr/compare/","/pt-br/compare/"])assert.equal(decisionComparisonHref(p,a,b),p+"?left="+a+"&right="+b);
 for(const p of ["//example.org/compare/","https://example.org/compare/","/tr/compare/?x=1","/tr/../compare/","/xx/compare/","/compare/#x","/compare/\n"])assert.equal(decisionComparisonHref(p,a,b),null);
 assert.equal(decisionComparisonHref("/compare/",a,a.toUpperCase()),null);
 assert.equal(decisionComparisonHref("/compare/","invalid",b),null);
});
test("current purchase review reports every check and full documented source, not a certificate",async()=>{
 const {decisionReviewText,INSPECTION_KEYS}=await import("../src/lib/decision-workbench.mjs");
 const c=JSON.parse(readFileSync(new URL("../src/lib/purchase-journey-copy.json",import.meta.url),"utf8"));
 const labels=Object.fromEntries(INSPECTION_KEYS.map(k=>[k,k]));
 const longSource="https://example.org/"+ "a".repeat(1000),model={slug:"exact-variant",name:"Model A · variant B · market C · 2025",facts:[{...f,url:longSource}]};
 for(const p of Object.values(c)){
  const copy={...p,noFacts:"QA no evidence"};
  const report=decisionReviewText(model,["identity"],labels,copy,f=>String(f.value)+" "+f.unit);
  assert.ok(report.includes(longSource));assert.ok(report.includes(model.slug));assert.ok(report.includes(p.reportNote));
  assert.ok(report.includes("identity: "+p.checkedByUser));assert.ok(report.includes("mechanic: "+p.notChecked));
  assert.ok(decisionReviewText({...model,facts:[]},[],labels,copy,String).includes(copy.noFacts));
  assert.throws(()=>decisionReviewText(model,["unknown"],labels,copy,String));
  assert.throws(()=>decisionReviewText({...model,facts:[{...f,url:"javascript:alert(1)"}]},[],labels,copy,String));
 }
});

test("unresolved inspection questions derive only from unchecked items and stay in local text report",async()=>{
 const {unresolvedInspectionQuestions,decisionReviewText,INSPECTION_KEYS}=await import("../src/lib/decision-workbench.mjs");
 const all=JSON.parse(readFileSync(new URL("../src/lib/purchase-journey-copy.json",import.meta.url),"utf8"));
 for(const p of Object.values(all)){
  assert.deepEqual(Object.keys(p.questions),[...INSPECTION_KEYS]);
  assert.deepEqual(unresolvedInspectionQuestions(["identity","engine"],p.questions).map(item=>item.key),INSPECTION_KEYS.filter(k=>!["identity","engine"].includes(k)));
  assert.deepEqual(unresolvedInspectionQuestions([...INSPECTION_KEYS],p.questions),[]);
  const labels=Object.fromEntries(INSPECTION_KEYS.map(k=>[k,k])),copy={...p,noFacts:"QA unavailable"};
  const model={slug:"qa-model",name:"QA Model",facts:[f]};
  const report=decisionReviewText(model,["identity"],labels,copy,f=>String(f.value)+" "+f.unit);
  assert.ok(report.includes(p.questions.mechanic));assert.ok(!report.includes(p.questions.identity));assert.ok(!report.includes(p.allMarked));
  assert.ok(decisionReviewText(model,[...INSPECTION_KEYS],labels,copy,String).includes(p.allMarked));
  assert.throws(()=>unresolvedInspectionQuestions(["identity","identity"],p.questions));
  assert.throws(()=>unresolvedInspectionQuestions([],{...p.questions,mechanic:""}));
 }
});

test("selected model threshold assessment distinguishes a known shortfall and conflicting or absent measurement",async()=>{
 const {reviewRequirementAssessment}=await import("../src/lib/decision-workbench.mjs");
 const pto={...f,key:"pto_power_hp",unit:"hp",context:"Rated PTO",rpm:540,value:45};
 const req=[{reference:f,minimum:1200},{reference:pto,minimum:40}];
 const result=reviewRequirementAssessment([f,pto],req);
 assert.equal(result.state,"insufficient");assert.deepEqual(result.rows.map(x=>[x.state,x.margin]),[["insufficient",-200],["matched",5]]);
 const mixed=reviewRequirementAssessment([f,{...pto,rpm:1000}],req);
 assert.equal(mixed.state,"insufficient");assert.deepEqual(mixed.rows.map(x=>x.state),["insufficient","unknown"]);
 assert.equal(reviewRequirementAssessment([{...f,value:1300},pto,{...pto,value:70}],req).state,"unknown");
 assert.equal(reviewRequirementAssessment([{...f,value:1300},pto],req).state,"matched");
 assert.throws(()=>reviewRequirementAssessment([f],[req[0],req[0]]));
});
test("per-criterion evidence coverage does not overstate all-requirements matches or include duplicate identities",()=>{
 const pto={...f,key:"pto_power_hp",unit:"hp",context:"Rated PTO",rpm:540,value:45};
 const req=[{reference:f,minimum:1200},{reference:pto,minimum:40}];
 const models=[{slug:"selected",name:"Selected",facts:[f,pto]},{slug:"pass",name:"Pass",facts:[{...f,value:1300},pto]},{slug:"below-missing",name:"Below and missing",facts:[f]},{slug:"missing",name:"Missing",facts:[pto]},{slug:"duplicate",name:"Duplicate",facts:[f,pto]},{slug:"duplicate",name:"Duplicate 2",facts:[{...f,value:1300},pto]}];
 const result=screenModelRequirements(models,req,"selected");
 assert.deepEqual(result.matches.map(m=>m.slug),["pass"]);
 assert.equal(result.missing,2);assert.equal(result.insufficient,0);
 assert.deepEqual(result.coverage,[{matched:1,insufficient:1,unknown:1},{matched:2,insufficient:0,unknown:1}]);
});

test("both screen paths and selected model index exclude every duplicate slug, including malformed duplicates",()=>{
 const models=[{slug:"duplicate",name:"First",facts:[f]},{slug:"duplicate",name:"",facts:[]},{slug:"unique",name:"Unique",facts:[f]}];
 assert.deepEqual(unambiguousReviewModels(models).map(m=>m.slug),["unique"]);
 assert.deepEqual(screenModels(models,f,1).map(m=>m.slug),["unique"]);
 assert.deepEqual(screenModelRequirements(models,[{reference:f,minimum:1}]).matches.map(m=>m.slug),["unique"]);
 assert.deepEqual(unambiguousReviewModels([...models,{slug:"unique",name:"Other",facts:[]}]),[]);
 assert.throws(()=>unambiguousReviewModels(null));
 const client=readFileSync(new URL("../src/lib/decision-workbench-client.mjs",import.meta.url),"utf8");
 assert.ok(client.includes("unambiguousReviewModels(rawModels)"));
 assert.ok(client.includes('catch{return {slug:o.value,id:o.dataset.modelId,name:"",facts:[]}}'));
});

test("alternate slugs with the same exact UUID are ambiguous even when case or display metadata differs",()=>{
 const id="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
 const rows=[{slug:"one",name:"One",id,facts:[f]},{slug:"two",name:"",id:id.toUpperCase(),facts:[]},{slug:"three",name:"Three",id:"11111111-2222-3333-4444-555555555555",facts:[f]}];
 assert.deepEqual(unambiguousReviewModels(rows).map(m=>m.slug),["three"]);
 assert.deepEqual(screenModelRequirements(rows,[{reference:f,minimum:1}]).matches.map(m=>m.slug),["three"]);
});
