import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ESTIMATE_SCENARIOS,farmEstimateScenario,farmEstimateScenarioReport} from "../src/lib/farm-estimates.mjs";
import {farmActionQueue} from "../src/lib/farm-overview.mjs";
import {REQUEST_TYPES,REQUEST_GUIDES,requestDraft} from "../src/lib/farm-request.mjs";
import {serviceReport} from "../src/lib/source-network.mjs";
import {priceObservationImpact,priceObservationReport} from "../src/lib/price-observation.mjs";
import {accountMonthlySummary,accountMonthlyCsv} from "../src/lib/farm-accounts.mjs";
import {investmentScenarios,investmentDecisionDetails} from "../src/lib/farm-investment-scenarios.mjs";
import {backupSectionCounts,SECTIONS} from "../src/lib/farm-backup.mjs";
const json=name=>JSON.parse(readFileSync(new URL("../src/lib/"+name+".json",import.meta.url),"utf8"));
const copy=json("project-content-copy");
test("every locale has complete content keys and exact count placeholders",()=>{
 assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());
 for(const [locale,labels] of Object.entries(copy)){
  assert.deepEqual(Object.keys(labels).sort(),Object.keys(copy.en).sort(),locale);
  for(const [key,value] of Object.entries(labels))assert.ok(typeof value==="string"&&value.trim(),locale+":"+key);
  assert.equal(labels.showing.split("{visible}").length,2);assert.equal(labels.showing.split("{total}").length,2);
  assert.equal(labels.atlasVisibleBrandCount.split("{visible}").length,2);assert.equal(labels.atlasVisibleBrandCount.split("{total}").length,2);
  for(const key of REQUEST_TYPES)assert.ok(labels[REQUEST_GUIDES[key]]);
 }
});
test("four worked examples and scenario comparisons change only one entered variable",()=>{
 const examples=Object.entries(ESTIMATE_SCENARIOS);
 assert.equal(examples.length,4);
 for(const [kind,s] of examples){
  const input={...s.input},before=structuredClone(input);
  const result=farmEstimateScenario(kind,input,s.alternative);
  assert.deepEqual(input,before);
  assert.equal(result.field,s.field);
  assert.deepEqual(result.difference,result.compared.map((n,i)=>n-result.baseline[i]));
  assert.throws(()=>farmEstimateScenario(kind,input,NaN));
  assert.deepEqual(farmEstimateScenario(kind,input,input[s.field]).difference.map(x=>x===0),result.baseline.map(()=>true));
  for(const lang of Object.keys(copy)){
   const report=farmEstimateScenarioReport(kind,input,s.alternative,json("farm-estimates-copy")[lang],copy[lang]);
   assert.ok(report.includes(copy[lang].scenarioNote));assert.ok(report.includes(copy[lang].difference));
  }
 }
 assert.deepEqual(farmEstimateScenario("pricing",ESTIMATE_SCENARIOS.pricing.input,10).compared,[600,660,132]);
 assert.deepEqual(farmEstimateScenario("energy",ESTIMATE_SCENARIOS.energy.input,75).compared,[150,37.5]);
 assert.deepEqual(farmEstimateScenario("emissions",ESTIMATE_SCENARIOS.emissions.input,80).compared,[160,.16]);
 assert.throws(()=>farmEstimateScenario("irrigation",ESTIMATE_SCENARIOS.irrigation.input,0));
});
test("farm queue handles seven calendar days across a year boundary and independent damaged sections",()=>{
 const base={kind:"task",title:"QA",done:false},planner=[
  {...base,id:"old",due:"2026-12-29"},{...base,id:"today",due:"2026-12-30"},
  {...base,id:"last",due:"2027-01-05"},{...base,id:"outside",due:"2027-01-06"},{...base,id:"done",due:"2026-12-29",done:true}];
 const machines=[{id:"due",name:"Due",meter:120,target:100},{id:"exact",name:"Exact",meter:50,target:50},{id:"future",name:"Future",meter:10,target:100},{id:"unknown",name:"Unknown",meter:20,target:null}];
 const result=farmActionQueue({planner,machines},"2026-12-30");
 assert.deepEqual(result.overdue.map(x=>x.id),["old"]);
 assert.deepEqual(result.upcoming.map(x=>x.id),["today","last"]);
 assert.deepEqual(result.service,[{name:"Due",remaining:-20},{name:"Exact",remaining:0}]);
 assert.equal(farmActionQueue({planner:null,machines},"2026-12-30").overdue,null);
 assert.equal(farmActionQueue({planner,machines:null},"2026-12-30").service,null);
 assert.throws(()=>farmActionQueue({planner,machines},"2026-02-30"));
});
test("request and service details are optional, bounded, user supplied, and included in every locale",()=>{
 const req=json("farm-request-copy"),svc=json("source-network-copy");
 const input={kind:"rental",item:"Synthetic implement",requirements:"Entered details",region:"",budget:"",timing:"QA deadline",included:"QA transport",questions:"QA written terms"};
 const service={model:"Synthetic model",kind:"start",when:"QA context",warning:"",observation:"QA observation",frequency:"QA frequency",recentWork:"QA maintenance",meter:"123.5"};
 for(const lang of Object.keys(copy)){
  const draft=requestDraft(input,req[lang],copy[lang]);
  for(const x of ["QA deadline","QA transport","QA written terms"])assert.ok(draft.includes(x));
  const report=serviceReport(service,svc[lang],copy[lang]);
  for(const x of ["QA frequency","QA maintenance","123.5"])assert.ok(report.includes(x));
  assert.ok(report.includes(svc[lang][27]));
 }
 assert.throws(()=>requestDraft({...input,timing:"x".repeat(241)},req.en,copy.en));
 assert.throws(()=>serviceReport({...service,meter:"-1"},svc.en,copy.en));
 assert.throws(()=>serviceReport({...service,meter:"Infinity"},svc.en,copy.en));
 assert.throws(()=>serviceReport({...service,recentWork:"x".repeat(601)},svc.en,copy.en));
});
test("same-quantity price impact is bounded and dates are not annualized",()=>{
 const x={item:"QA",market:"QA",currency:"TRY",unit:"kg",firstDate:"2026-01-01",lastDate:"2026-01-03",firstPrice:10,lastPrice:12};
 assert.deepEqual(priceObservationImpact(x,500),{elapsedDays:2,quantity:500,earlier:5000,later:6000,difference:1000});
 assert.equal(priceObservationImpact(x).difference,null);
 assert.equal(priceObservationImpact({...x,lastDate:x.firstDate},500).elapsedDays,0);
 for(const q of [0,-1,Infinity,"500",1e10])assert.throws(()=>priceObservationImpact(x,q));
 const report=priceObservationReport(x,json("price-observation-copy").en,String,{quantity:500,copy:copy.en});
 assert.ok(report.includes(copy.en.priceImpactNote));assert.ok(report.includes(copy.en.totalDifference+": 1000"));
});
test("monthly accounts use exact selected records, separate currencies and area-weighted crop yield",()=>{
 const cash={type:"cash",date:"2026-12-01",label:"QA",kind:"income",currency:"TRY",amount:1000};
 const harvest={type:"harvest",date:"2026-12-01",label:"=QA crop",area:2,kg:1000};
 const rows=[{...cash,id:"a"},{...cash,id:"b",kind:"expense",amount:300},{...cash,id:"usd",currency:"USD",amount:200},{...cash,id:"old",date:"2026-11-01"},{...harvest,id:"h1"},{...harvest,id:"h2",area:3,kg:500}];
 const result=accountMonthlySummary(rows);
 assert.deepEqual(result.cash.filter(x=>x.month==="2026-12"),[{month:"2026-12",currency:"TRY",income:1000,expense:300,net:700},{month:"2026-12",currency:"USD",income:200,expense:0,net:200}]);
 assert.deepEqual(result.harvest,[{month:"2026-12",crop:"=QA crop",area:5,kg:1500,yield:300}]);
 const csv=accountMonthlyCsv(rows.filter(x=>x.date.startsWith("2026-12")));
 assert.ok(!csv.includes("2026-11"));assert.ok(csv.includes("\"'=QA crop\""));
 assert.throws(()=>accountMonthlySummary([...rows,rows[0]]));
});
test("full-term nominal loan summary and crossing agree with existing ownership engine",()=>{
 const input={price:100000,down:20000,annualRate:0,termMonths:24,annualHours:400,annualHectares:100,fuelPerHour:8,fuelPrice:2,maintenancePerHour:4,otherPerHour:5,annualFixed:1000,rentalPerHour:75,resale:[80000,70000,60000,40000]};
 const details=investmentDecisionDetails(input);
 assert.equal(details.principal,80000);assert.ok(Math.abs(details.installments-80000)<1e-8);assert.equal(details.interest,0);
 for(const c of details.crossings){assert.ok(c.hours>0&&c.hours<=8760);const s=investmentScenarios({...input,annualHours:c.hours}).scenarios.find(x=>x.years===c.years);assert.ok(Math.abs(s.total-s.rental)<1e-7)}
 assert.ok(investmentDecisionDetails({...input,annualRate:8}).interest>0);
 assert.ok(investmentDecisionDetails({...input,rentalPerHour:null}).crossings.every(x=>x.hours===null));
 assert.equal(investmentDecisionDetails({...input,resale:[null,70000,60000,40000]}).crossings[0].hours,null);
 assert.throws(()=>investmentDecisionDetails({...input,down:100001}));
});
test("backup counts distinguish absent, valid and invalid local sections",()=>{
 const storage=new Map([[SECTIONS.field.key,JSON.stringify([{id:"job",date:"2026-12-01",kind:"seed",area:1,fuel:3,hours:1}])],[SECTIONS.planner.key,"{"]]);
 assert.deepEqual(backupSectionCounts({getItem:key=>storage.get(key)??null}),{field:1,machines:0,planner:null,accounts:0});
 assert.equal(storage.get(SECTIONS.planner.key),"{");
});

test("first-year cash flow uses actual scheduled repayments, independent of resale",()=>{
 const x={price:100000,down:20000,annualRate:0,termMonths:24,annualHours:400,annualHectares:null,fuelPerHour:8,fuelPrice:2,maintenancePerHour:4,otherPerHour:5,annualFixed:1000,rentalPerHour:null,resale:[null,null,null,null]};
 const result=investmentDecisionDetails(x);
 assert.equal(result.annualFuel,6400);assert.equal(result.annualMaintenance,1600);assert.equal(result.annualOther,2000);assert.equal(result.annualFixedCash,1000);
 assert.equal(result.annualOperatingCash,11000);assert.ok(Math.abs(result.averageOperatingMonth-11000/12)<1e-9);
 assert.ok(Math.abs(result.yearOnePayments-40000)<1e-8);assert.ok(Math.abs(result.yearOneTotal-71000)<1e-8);
 const short=investmentDecisionDetails({...x,termMonths:6});
 assert.ok(Math.abs(short.yearOnePayments-80000)<1e-8);assert.ok(Math.abs(short.yearOneTotal-111000)<1e-8);
 const cash=investmentDecisionDetails({...x,down:100000});
 assert.equal(cash.yearOnePayments,0);assert.equal(cash.yearOneTotal,111000);
 const interest=investmentDecisionDetails({...x,annualRate:8});
 assert.ok(interest.yearOnePayments>40000);assert.equal(interest.yearOnePayments,investmentScenarios({...x,annualRate:8}).scenarios[0].loanPayments);
});
