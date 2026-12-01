import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {comparePriceObservations,priceObservationReport} from "../src/lib/price-observation.mjs";
const a={item:"Synthetic wheat",market:"Example",unit:"kg",currency:"TRY",firstDate:"2026-01-01",lastDate:"2026-12-01",firstPrice:10,lastPrice:12};
test("same-context manual prices",()=>{assert.deepEqual(comparePriceObservations(a),{difference:2,percent:20});assert.deepEqual(comparePriceObservations({...a,lastPrice:0}),{difference:-10,percent:-100})});
test("reject invalid baseline, dates and context",()=>{for(const patch of [{firstPrice:0},{firstPrice:1e-300},{lastPrice:-1},{lastPrice:Infinity},{lastDate:"2025-01-01"},{firstDate:"2026-02-30"},{unit:" "},{currency:undefined}])assert.throws(()=>comparePriceObservations({...a,...patch}))});

test("price report retains the actual dates, comparable context and unverified source labels",()=>{
 const c=JSON.parse(readFileSync(new URL("../src/lib/price-observation-copy.json",import.meta.url),"utf8")).en;
 const report=priceObservationReport({...a,firstReference:"User invoice A",lastReference:"User quote B"},c);
 assert.match(report,/2026-01-01/);assert.match(report,/2026-12-01/);
 assert.match(report,/User invoice A/);assert.match(report,/User quote B/);
 assert.match(report,/20%/);assert.ok(report.includes(c[17]));assert.ok(report.includes(c[14]));
 for(const patch of [{firstReference:"x".repeat(241)},{lastReference:"a\nb"},{market:"Example\u0000"}])assert.throws(()=>priceObservationReport({...a,...patch},c));
});
