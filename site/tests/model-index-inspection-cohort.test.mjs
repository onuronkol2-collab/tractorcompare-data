import test from "node:test";
import assert from "node:assert/strict";
import {modelIndexInspectionCohort as cohort} from "../scripts/model-index-inspection-cohort.mjs";
const url=(locale,name,n)=>"https://tractorvs.com/"+(locale==="en"?"":locale+"/")+"tractors/"+name+"-"+n.toString(16).padStart(8,"0")+"/";
const row=(url,impressions)=>({url,impressions,clicks:0,position:impressions?12:null});
const day=date=>({date,impressions:1000,clicks:1,position:12});
const snap=(rows,second=false)=>({property:"sc-domain:tractorvs.com",searchType:"web",dimension:"page",finalized:true,startDate:second?"2026-11-27":"2026-11-23",endDate:second?"2026-11-30":"2026-11-26",dailyRows:Array.from({length:4},(_,i)=>day("2026-11-"+(i+(second?27:23)))),rows});
const a=url("tr","affected",1),b=url("de","missing",2),c=url("tr","control",3),d=url("de","control",4),e=url("tr","outside",5),f=url("ja","unrelated",6),g=url("tr","explicit-zero",7);
const prior=snap([row(a,100),row(b,90),row(c,95),row(d,80),row(e,300),row(f,90),row(g,50)]);
const current=snap([row(a,20),row(c,90),row(d,84),row(e,30),row(f,89),row(g,0)],true);
const inventory=[a,b,c,d,f,g];
test("decline, absent row, observed zero, stable comparison and outside inventory remain distinct",()=>{
 const x=cohort(prior,current,inventory);
 assert.equal(x.ready,true);
 assert.deepEqual(x.rows.filter(r=>r.cohort==="affected").map(r=>[r.url,r.currentImpressions]),[[a,20],[b,null],[g,0]]);
 assert.deepEqual(x.rows.filter(r=>r.cohort==="same-locale-control").map(r=>[r.url,r.matchedAffectedUrl]),[[c,a],[d,b]]);
 assert.deepEqual(x.rows.filter(r=>r.cohort==="outside-inventory-review").map(r=>r.url),[e]);
 assert.ok(!x.targets.includes(f));assert.equal(new Set(x.targets).size,x.targets.length);
});
test("incomplete or non-adjacent report coverage cannot rank incident targets",()=>{
 const x=cohort({...prior,dailyRows:prior.dailyRows.slice(1)},current,inventory);
 assert.equal(x.ready,false);assert.deepEqual(x.targets,[]);assert.deepEqual(x.previousMissingDates,["2026-11-23"]);
 assert.equal(cohort(prior,prior,inventory).ready,false);
});
test("small bounded sample favors locale coverage over repeated high-impression URLs",()=>{
 const extra=Array.from({length:20},(_,i)=>url("tr","additional",20+i));
 const p=snap([...prior.rows,...extra.map(u=>row(u,500))]);
 const n=snap([...current.rows,...extra.map(u=>row(u,1))],true);
 const x=cohort(p,n,[...inventory,...extra],{affectedLimit:2,controlLimit:1,outsideLimit:0});
 assert.equal(x.targets.length,3);assert.deepEqual(new Set(x.rows.filter(r=>r.cohort==="affected").map(r=>r.locale)),new Set(["tr","de"]));
});
test("reject malformed or duplicate inventory, invalid sample limit and mismatched report property",()=>{
 for(const i of [[],[a,a],[a+"?x=1"],["https://example.com/"],[null]])assert.throws(()=>cohort(prior,current,i));
 assert.throws(()=>cohort(prior,current,inventory,{affectedLimit:31}));
 assert.throws(()=>cohort(prior,current,inventory,{stableFraction:.8}));
 assert.throws(()=>cohort(prior,{...current,property:"sc-domain:example.com"},inventory));
});
test("noncanonical model aliases and non-model pages are never submitted for model inspection",()=>{
 const alias="https://tractorvs.com/tr/tractors/not-a-canonical-model/",home="https://tractorvs.com/";
 const x=cohort(snap([row(alias,100),row(home,100)]),snap([],true),[alias,home]);
 assert.equal(x.ready,false);assert.deepEqual(x.targets,[]);
});

test("do not substitute a very different exposure control when no comparable observation exists",()=>{
 const low=url("tr","small-control",30),huge=url("tr","huge-affected",31);
 const x=cohort(snap([row(low,10),row(huge,1000)]),snap([row(low,10),row(huge,1)],true),[low,huge]);
 assert.deepEqual(x.targets,[huge]);assert.equal(x.counts.selectedControls,0);
});

test("decline threshold matches current main exact ratio at fractional boundary",()=>{
 const u=url("tr","ratio-boundary",41);
 const p=snap([row(u,100)]),n=snap([row(u,71)],true);
 const x=cohort(p,n,[u],{lossFraction:.29,stableFraction:.1});
 assert.equal(x.rows[0].reason,"observed-decline");
});
