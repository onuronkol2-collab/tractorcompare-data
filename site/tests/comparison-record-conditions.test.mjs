import test from "node:test";
import assert from "node:assert/strict";
import {comparisonSpecs} from "../src/lib/comparison-specs.ts";
import {requiresConditionCaution} from "../src/lib/compare-conditions.ts";
import {LOCALES} from "../src/lib/locales.ts";
const url="https://www.mccormick-tractors.com/catalog.pdf";
const row=(id,patch={})=>({spec_id:id,canonical_key:"rear_lift_capacity",spec_name:"Rear lift capacity",spec_value:"3000",unit:"kg",measurement_standard:"At link ends",rated_rpm:2100,verified_at:"2026-11-18T12:00:00Z",source_url:url,source_type:"manufacturer_specification",evidence_text:"Synthetic test fixture",...patch});
const model=specifications=>({tractor_id:"fixture",brand_name:"McCormick",model_name:"Example",variant:null,market:"Europe",model_year:null,specifications});
test("comparison never removes an unknown measurement context in favor of a known context",()=>{
 const original=[row("a"),row("b",{measurement_standard:null}),row("c"),row("d",{rated_rpm:2200}),row("e",{source_url:"https://www.mccormick-tractors.com/other.pdf"})];
 const before=JSON.stringify(original);
 for(const lang of LOCALES){
  const rows=comparisonSpecs(model(original),lang);
  assert.equal(rows.length,4);
  assert.deepEqual(rows.map(x=>x.context),["At link ends",null,"At link ends","At link ends"]);
  assert.deepEqual(rows.map(x=>x.rpm),[2100,2100,2200,2100]);
  assert.equal(requiresConditionCaution(rows[0].key,rows,[]),true);
  assert.equal(JSON.stringify(original),before);
 }
});
