import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { extractAdvisorFacts, selectAdvisorFacts } from "../src/lib/advisor-evidence.ts";
import { advisorText, advisorTranslationIssues } from "../src/lib/advisor-i18n.ts";
import { LOCALES } from "../src/lib/locales.ts";

const tractor = (specifications) => ({
  brand_name:"Başak Traktör", specifications,
});
const spec = (key, value, unit, overrides={}) => ({
  spec_id:key,spec_name:key,canonical_key:key,spec_value:value,unit,
  evidence_text:"Fixture excerpt from original manufacturer brochure",
  verified_at:"2026-11-21T00:00:00Z",
  source_type:"manufacturer_specification",
  source_url:"https://www.basaktraktor.com.tr/technical-specifications",
  measurement_standard:null,rated_rpm:null,...overrides,
});
const farm={
  country:"TR",hectares:5,crop:"grain",terrain:"flat",soil:"medium",
  operation:"general",implement:"light",implements:[],trailer:"none",
  annualHours:200,condition:"either",budget:null,servicePriority:true,
};

test("technical facts require approved, evidenced manufacturer or reviewed sources",()=>{
  const facts=extractAdvisorFacts(tractor([
    spec("pto_speeds","540 / 540E","rpm"),
    spec("rear_lift_capacity","2100","kg"),
    spec("overall_width","1650","mm",{verified_at:null}),
    spec("hydraulic_main_flow","60","L/min",{source_url:"https://phishing.example/data"}),
    spec("transmission_type","Synchromesh",null,{evidence_text:""}),
  ]));
  assert.deepEqual(facts.map(f=>f.kind),["pto","rearLift"]);
  assert.ok(facts.every(f=>f.sourceUrl.startsWith("https://www.basaktraktor.com.tr/")));
  assert.ok(facts.every(f=>f.provenance==="manufacturer"));
});

test("conflicting claimed measurements are omitted instead of cherry-picked",()=>{
  const facts=extractAdvisorFacts(tractor([
    spec("pto_speeds","540","rpm"),
    spec("rear_pto_speeds","1000","rpm"),
    spec("rear_lift_capacity","2000","kg"),
    spec("rear_lift_capacity","2500","kg",{spec_id:"lift-2"}),
    spec("drivetrain","4WD",null),
  ]));
  assert.deepEqual(facts.map(f=>f.kind),["drivetrain"]);
});

test("equipment selection reveals relevant documented facts without claiming fit",()=>{
  const facts=extractAdvisorFacts(tractor([
    spec("pto_speeds","540","rpm"),
    spec("rear_lift_capacity","2000","kg"),
    spec("hydraulic_service_flow_standard_lpm","58","L/min"),
    spec("hydraulic_main_flow","70","L/min"),
    spec("overall_width","1500","mm"),
    spec("transmission_type","Synchromesh",null),
  ]));
  assert.deepEqual(selectAdvisorFacts(facts,{...farm,implements:["mower"]}).map(f=>f.kind),["pto"]);
  assert.deepEqual(selectAdvisorFacts(facts,{...farm,implements:["plow"]}).map(f=>f.kind),["rearLift"]);
  assert.deepEqual(selectAdvisorFacts(facts,{...farm,implements:["front_loader"]}).map(f=>f.kind),["hydraulicService"]);
  assert.deepEqual(selectAdvisorFacts(facts,{...farm,crop:"orchard"}).map(f=>f.kind),["width"]);
  assert.deepEqual(selectAdvisorFacts(facts,{...farm,annualHours:900}).map(f=>f.kind),["transmission"]);
});

test("all explanatory evidence labels are translated to all ten locales",()=>{
  assert.deepEqual(advisorTranslationIssues(),[]);
  for(const locale of LOCALES){
    for(const key of [
      "factTitle","factCaution","factSource","factManufacturer","factIndependent","factMeasurement","factRpm","factVerifiedDate","factRecord",
      "fact_pto","fact_rearLift","fact_hydraulicService","fact_hydraulicMain",
      "fact_width","fact_transmission","fact_drivetrain",
    ]) assert.ok(advisorText(locale,key).trim().length>=1,locale+"/"+key); // CJK labels may contain 2 characters.
  }
});

test("advisor never hides an unsupported competing row and keeps the remaining source conditions",()=>{
 const valid=spec("rear_lift_capacity","2000","kg",{measurement_standard:"At link ends",rated_rpm:2100});
 const pto=spec("pto_speeds","540 / 540E","rpm");
 for(const patch of [{source_url:null},{verified_at:null},{measurement_standard:"610 mm behind link ends"},{unit:"lb"},{spec_value:"2500"},{rated_rpm:-1},{spec_id:valid.spec_id}]){
  const other=spec("rear_hitch_lift_capacity_kg","2000","kg",{spec_id:"lift-alias",measurement_standard:"At link ends",rated_rpm:2100,...patch});
  const facts=extractAdvisorFacts(tractor([valid,other,pto]));
  assert.deepEqual(facts.map(x=>x.kind),["pto"]);
 }
 const facts=extractAdvisorFacts(tractor([valid,pto]));
 const lift=facts.find(x=>x.kind==="rearLift");
 assert.equal(lift.context,"At link ends");
 assert.equal(lift.rpm,2100);
 assert.deepEqual(lift.record,{id:valid.spec_id,anchor:"spec-record-"+valid.spec_id,verifiedDate:"2026-11-21"});
 assert.ok(!("evidence_text" in lift));
 for(const bad of ["0","-100","unknown"])assert.deepEqual(extractAdvisorFacts(tractor([spec("overall_width",bad,"mm")])),[]);
});

test("farm advisor displays only original measurement note, checked date and model-local record reference",()=>{
 const s=readFileSync(new URL("../src/components/FarmAdvisor.astro",import.meta.url),"utf8");
 assert.match(s,/fact\.context/);
 assert.match(s,/fact\.rpm/);
 assert.match(s,/factVerifiedDate/);
 assert.match(s,/record\.verifiedDate/);
 assert.match(s,/\/#"\+record.anchor/);
 assert.match(s,/timeZone:"UTC"/);
 assert.doesNotMatch(s,/fact\.evidence_text/);
});


test("advisor evidence selects the same earliest source and stable record on ties",()=>{
 const first=spec("rear_lift_capacity","2000","kg",{spec_id:"z",source_url:"https://www.basaktraktor.com.tr/z"});
 const best=spec("rear_lift_capacity","2000","kg",{spec_id:"a",source_url:"https://www.basaktraktor.com.tr/a"});
 const tie={...best,spec_id:"later"};
 const input=tractor([first,best,tie]);
 assert.equal(extractAdvisorFacts(input)[0]?.record.id,"a");
 assert.equal(extractAdvisorFacts(tractor([tie,first,best]))[0]?.record.id,"later");
 assert.deepEqual(extractAdvisorFacts(tractor([first,best,{...tie,spec_value:"2100"}])),[]);
 assert.deepEqual(extractAdvisorFacts(tractor([first,best,{...tie,evidence_text:null}])),[]);
 assert.equal(first.spec_value,"2000");
});
