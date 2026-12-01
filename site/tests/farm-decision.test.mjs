import {test} from "node:test";import assert from "node:assert/strict";
import {ownershipCost,convertFarmUnit,implementScreen,implementScreenDetails,FARM_AREA_UNITS,validateMaintenanceNote,readMaintenanceHistory,appendMaintenanceRecord,maintenanceTotals,parseMaintenanceExport,MAX_MAINTENANCE_EXPORT_BYTES} from "../src/lib/farm-decision.mjs";
import {farmDecisionText} from "../src/lib/farm-decision-i18n.ts";
import {LOCALES} from "../src/lib/locales.ts";
const base={purchase:50000,deposit:10000,rate:5,months:60,resale:20000,years:10,rent:50,hours:200,operating:20};
test("fixed monthly amortization, zero interest, annual depreciation and comparable rent",()=>{
 const x=ownershipCost(base);assert.ok(Math.abs(x.payment-754.84934576)<0.01);assert.equal(x.depreciation,3000);assert.equal(x.ownership,7000);assert.equal(x.rental,10000);assert.equal(ownershipCost({...base,rate:0}).interest,0);
 for(const patch of [{deposit:50001},{resale:50001},{months:1.5},{rate:-1},{years:0},{hours:8761},{rent:Infinity}])assert.throws(()=>ownershipCost({...base,...patch}),RangeError);
});
test("mechanical HP is not PS and area conversion is reversible",()=>{
 assert.ok(Math.abs(convertFarmUnit(100,"HP").kW-74.569987)<1e-5);assert.equal(convertFarmUnit(1,"ha").decare,10);assert.ok(Math.abs(convertFarmUnit(convertFarmUnit(1,"acre").ha,"ha").acre-1)<1e-12);assert.throws(()=>convertFarmUnit(1,"constructor"));
});
test("equipment fails closed on missing and invalid values; numerical match is not certification",()=>{
 assert.equal(implementScreen([[30,25],[40,40],[1500,1000]]),"matched");assert.equal(implementScreen([[30,35],[null,40],[1500,1000]]),"insufficient");assert.equal(implementScreen([[null,25],[40,40],[1500,1000]]),"unknown");assert.equal(implementScreen([[NaN,0],[40,40],[1500,1000]]),"unknown");
});
test("local note is explicit bounded numeric data and strips extra properties",()=>{assert.deepEqual(validateMaintenanceNote({model:"  A  ",meter:10,fuel:3,cost:20,extra:"secret"}),{model:"A",meter:10,fuel:3,cost:20});assert.throws(()=>validateMaintenanceNote({model:"",meter:0,fuel:0,cost:0}));assert.throws(()=>validateMaintenanceNote({model:"A",meter:-1,fuel:0,cost:0}));});
test("complete localized copy for every supported language",()=>{for(const lang of LOCALES){const copy=farmDecisionText(lang);assert.equal(Object.keys(copy).length,75);assert.ok(Object.values(copy).every(x=>typeof x==="string"&&x.trim()));}assert.equal(new Set(LOCALES.map(l=>farmDecisionText(l).finance)).size,10);});

test("break-even is positive only when rent exceeds running cost and depreciation is positive",()=>{assert.equal(ownershipCost(base).breakEven,100);assert.equal(ownershipCost({...base,rent:20}).breakEven,null);assert.equal(ownershipCost({...base,resale:50000}).breakEven,null);});
test("maintenance history preserves legacy notes, appends, totals, rejects corrupt and oversized history",()=>{const note={model:"A",meter:10,fuel:3,cost:20};const old=readMaintenanceHistory(note);const next=appendMaintenanceRecord(old,{model:"B",meter:20,fuel:4,cost:30});assert.deepEqual(maintenanceTotals(readMaintenanceHistory(next)),{count:2,fuel:7,cost:50});assert.equal(old.length,1);assert.deepEqual(readMaintenanceHistory(null),[]);assert.throws(()=>appendMaintenanceRecord(Array(200).fill(note),note));assert.throws(()=>readMaintenanceHistory({version:2,records:[{...note,fuel:-1}]}));assert.throws(()=>readMaintenanceHistory({version:2,records:Array(201).fill(note)}));});

test("portable local history import rejects invalid, oversize and unsupported exports",()=>{const valid={version:2,records:[{model:"A",meter:1,fuel:2,cost:3}]};assert.deepEqual(parseMaintenanceExport(JSON.stringify(valid)),valid);for(const input of ["{}","null","not json","x".repeat(262145),JSON.stringify({...valid,records:[{...valid.records[0],cost:-1}]})])assert.throws(()=>parseMaintenanceExport(input));});

import {AREA_SQM,farmAreaInHectares} from "../src/lib/farm-cost.mjs";
import {farmDecisionEnhancementText} from "../src/lib/farm-decision-enhancement-i18n.ts";
test("all six area units share one reversible conversion table with field tools",()=>{
 assert.deepEqual(FARM_AREA_UNITS,["ha","decare","acre","m2","mu","tan"]);
 for(const unit of FARM_AREA_UNITS){
  const x=convertFarmUnit(100,unit);assert.ok(Math.abs(x.ha-farmAreaInHectares(100,unit))<1e-12);
  for(const target of FARM_AREA_UNITS)assert.ok(Math.abs(convertFarmUnit(x[target],target)[unit]-100)<1e-10);
 }
 assert.equal(convertFarmUnit(1,"ha").mu,15);
 assert.equal(convertFarmUnit(1,"ha").m2,10000);
 assert.equal(convertFarmUnit(0,"tan").m2,0);
 assert.ok(Object.isFrozen(AREA_SQM));
});
test("equipment margins preserve deficits, exact equality and missing evidence",()=>{
 assert.deepEqual(implementScreenDetails([[20,30],[40,40],[null,1000]]),{state:"insufficient",rows:[{state:"insufficient",margin:-10},{state:"matched",margin:0},{state:"unknown",margin:null}]});
 assert.equal(implementScreenDetails([[35,30],[40,40],[null,1000]]).state,"unknown");
 assert.equal(implementScreenDetails([[35,30],[40,40],[1200,1000]]).rows[2].margin,200);
 for(const bad of [NaN,Infinity,-1,1e10,"20"])assert.equal(implementScreenDetails([[bad,null],[40,30],[1200,1000]]).state,"unknown");
});
test("decision detail and checklist copy are complete in all ten locales",()=>{
 for(const locale of LOCALES){const copy=farmDecisionEnhancementText(locale);assert.equal(Object.keys(copy).length,6);assert.ok(Object.values(copy).every(v=>typeof v==="string"&&v.trim()));}
 assert.equal(new Set(LOCALES.map(l=>farmDecisionEnhancementText(l).progress)).size,10);
});

test("tiny positive interest cannot underflow small principal payments to zero",()=>{
 const fixture={...base,purchase:0.01,deposit:0,resale:0,months:60,rate:Number.MIN_VALUE*1200};
 const result=ownershipCost(fixture);
 assert.ok(result.payment>0&&Number.isFinite(result.payment));
 assert.ok(Math.abs(result.payment-0.01/60)<1e-12);
 assert.equal(ownershipCost({...fixture,deposit:0.01}).payment,0);
 assert.ok(Number.isFinite(ownershipCost({...base,rate:Number.MIN_VALUE}).payment));
});
test("maintenance file limits count UTF-8 bytes as well as string length",()=>{
 const valid={version:2,records:[],padding:"界".repeat(Math.floor(MAX_MAINTENANCE_EXPORT_BYTES/2))};
 const raw=JSON.stringify(valid);
 assert.ok(raw.length<MAX_MAINTENANCE_EXPORT_BYTES);
 assert.ok(new TextEncoder().encode(raw).byteLength>MAX_MAINTENANCE_EXPORT_BYTES);
 assert.throws(()=>parseMaintenanceExport(raw),/Invalid history file/);
});

test("incomplete equipment pairs and sparse maintenance histories fail closed",()=>{
 const incomplete=Array(2);incomplete[0]=30;
 for(const pairs of [Array(3),[[35,30],incomplete,[1200,1000]]])assert.deepEqual(implementScreenDetails(pairs),{state:"unknown",rows:Array.from({length:3},()=>({state:"unknown",margin:null}))});
 const note={model:"A",meter:1,fuel:2,cost:3};
 assert.throws(()=>readMaintenanceHistory({version:2,records:Array(1)}));
 assert.throws(()=>appendMaintenanceRecord(Array(1),note));
});
