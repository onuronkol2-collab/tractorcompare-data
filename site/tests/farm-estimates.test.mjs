import test from "node:test";
import assert from "node:assert/strict";
import {ESTIMATE_TOOLS,farmEstimate,farmEstimateReport} from "../src/lib/farm-estimates.mjs";
import {readFileSync} from "node:fs";
test("four estimates use entered values only",()=>{
 assert.deepEqual(farmEstimate("irrigation",{area:2,depth:10,efficiency:80}),[250,200]);
 assert.deepEqual(farmEstimate("pricing",{hours:5,hourly:100,other:100,markup:20}),[600,720,144]);
 assert.deepEqual(farmEstimate("energy",{power:50,hours:4,load:50}),[100,25]);
 assert.deepEqual(farmEstimate("emissions",{litres:100,factor:2}),[200,.2]);
});
test("reject invalid and missing inputs",()=>{
 for(const [kind,input] of [["irrigation",{area:1,depth:1,efficiency:0}],["pricing",{hours:0,hourly:1,other:0,markup:0}],["energy",{power:1,hours:NaN,load:1}],["emissions",{litres:1}],["__proto__",{}]])assert.throws(()=>farmEstimate(kind,input));
});
test("ten locales cover all estimate labels",()=>{
 const c=JSON.parse(readFileSync(new URL("../src/lib/farm-estimates-copy.json",import.meta.url),"utf8"));assert.equal(Object.keys(c).length,10);
 for(const labels of Object.values(c))for(const t of Object.values(ESTIMATE_TOOLS))for(const i of [t.title,t.note,...t.outputs,...t.fields.map(f=>f[1])])assert.ok(typeof labels[i]==="string"&&labels[i].trim());
});

test("estimate reports include entered assumptions, calculated values and actual limitations",()=>{
 const copy=JSON.parse(readFileSync(new URL("../src/lib/farm-estimates-copy.json",import.meta.url),"utf8"));
 const report=farmEstimateReport("irrigation",{area:2,depth:10,efficiency:80},copy.en);
 assert.match(report,/Area \(ha\): 2/);assert.match(report,/Gross water \(m³\): 250/);
 assert.ok(report.includes(copy.en[10]));assert.ok(report.includes(copy.en[1]));
 for(const lang of Object.keys(copy))assert.ok(farmEstimateReport("emissions",{litres:100,factor:2},copy[lang]).includes(copy[lang][32]));
 assert.throws(()=>farmEstimateReport("irrigation",{area:2,depth:10,efficiency:0},copy.en));
});
