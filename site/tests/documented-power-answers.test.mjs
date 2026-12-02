import test from "node:test";
import assert from "node:assert/strict";
import {documentedPowerAnswers} from "../src/lib/documented-power-answers.ts";
import {modelEvidenceAnswers} from "../src/lib/model-evidence-answers.ts";
import {LOCALES} from "../src/lib/locales.ts";
const source="https://www.mccormick-tractors.com/catalog.pdf";
const spec=(patch={})=>({spec_id:"one",canonical_key:"engine_max_power_kw",spec_name:"Maximum engine power",spec_value:"100",unit:"kW",measurement_standard:"ISO TR 14396",rated_rpm:null,verified_at:"2026-11-18T12:00:00Z",source_url:source,source_type:"manufacturer_specification",evidence_text:"Synthetic test only",...patch});
const model=(rows)=>({tractor_id:"fixture",brand_name:"McCormick",model_name:"Example",market:"Europe",variant:null,model_year:null,specifications:rows});
test("maximum kW is source-backed, separate from rated horsepower, and localized",()=>{
 for(const lang of LOCALES){
  const row=spec();
  const answers=modelEvidenceAnswers(model([row]),lang);
  assert.equal(answers.length,1);
  assert.equal(answers[0].id,"engine-maximum-kw");
  assert.ok(answers[0].answer.includes("100 kW"));
  assert.equal(answers[0].measurementNote,"ISO TR 14396");
  assert.equal(answers[0].sourceUrl,source);
  assert.equal(answers[0].sourceType,"manufacturer");
 }
});
test("conflicting or unsupported rows block only their own engineering answer",()=>{
 for(const patch of [{unit:"hp"},{spec_value:"100-120"},{spec_value:"0"},{source_url:"https://example.org/"},{verified_at:null},{measurement_standard:"Other ISO"},{rated_rpm:2100},{spec_name:"Nominal engine power"}]){
  assert.deepEqual(documentedPowerAnswers(model([spec(patch)]),"Example","en"),[]);
  assert.deepEqual(documentedPowerAnswers(model([spec(),spec({spec_id:"two",...patch})]),"Example","en"),[]);
 }
 assert.deepEqual(documentedPowerAnswers(model([spec(),spec({spec_id:"two",spec_value:"101"})]),"Example","en"),[]);
});
test("ISO number is not guessed and rated/max kW stay distinct",()=>{
 const answer=documentedPowerAnswers(model([spec({measurement_standard:"ISO (number unspecified in brochure)"})]),"Example","tr")[0];
 assert.match(answer.measurementNote,/belirtilmemiş/);
 assert.doesNotMatch(answer.measurementNote,/14396/);
 const common={source_url:"https://cnhi-p-001-delivery.sitecorecontenthub.cloud/api/public/content/7eeca058f2bd4fe6892c36fcb39769a1?v=ebff5e26"};
 const steyr={...model([spec({...common,canonical_key:"engine_rated_power_ece_r120_kw",spec_name:"Nominal motor gücü (ECE R120, kW)",measurement_standard:"ECE R120, nominal power",spec_value:"147"}),spec({...common,spec_id:"max",canonical_key:"engine_max_power_ece_r120_kw",spec_name:"Azami motor gücü (ECE R120, kW)",measurement_standard:"ECE R120, maximum power",spec_value:"166"})]),brand_name:"Steyr"};
 assert.deepEqual(documentedPowerAnswers(steyr,"6200 IMPULS","en").map(x=>x.id),["engine-rated-kw","engine-maximum-kw"]);
});
test("conditional Valtra boost is not promoted to continuous or PTO power",()=>{
 const row=spec({canonical_key:"engine_boost_power_kw",spec_name:"Maximum boost power (kW)",measurement_standard:"Boost operating conditions apply",spec_value:"148",source_url:"https://www.valtra.com/content/dam/Brands/Valtra/en/Products/Brochures/2025/Valtra_Modelrange_brochure_2025_UK_screen-0201.pdf"});
 const valtra={...model([row]),brand_name:"Valtra"};
 const answer=documentedPowerAnswers(valtra,"N175","en")[0];
 assert.equal(answer.id,"engine-boost-kw");
 assert.match(answer.answer,/148 kW/);
 assert.match(answer.answer,/not a continuous or PTO power guarantee/);
 assert.deepEqual(documentedPowerAnswers({...valtra,specifications:[{...row,measurement_standard:"Unknown"}]},"N175","en"),[]);
});

test("maximum without boost retains its qualifier; mixed conditions cannot become one answer",()=>{
 const row=spec({spec_name:"Maximum engine power without boost"});
 assert.match(documentedPowerAnswers(model([row]),"Example","en")[0].answer,/without boost/);
 assert.match(documentedPowerAnswers(model([row]),"Example","tr")[0].answer,/takviye olmadan/);
 assert.deepEqual(documentedPowerAnswers(model([row,spec({spec_id:"other"})]),"Example","en"),[]);
});

test("power answers cannot ignore padded alias keys or ambiguous record identifiers",()=>{
 const row=spec();
 for(const other of [spec({spec_id:"other",canonical_key:" ENGINE_MAX_POWER_KW ",spec_value:"110"}),spec({source_url:row.source_url}),spec({spec_id:"other",verified_at:"2026-11-18"})]){
  assert.deepEqual(documentedPowerAnswers(model([row,other]),"Example","en"),[]);
 }
 const a=documentedPowerAnswers(model([row]),"Example","en")[0];
 assert.deepEqual(a.record,{id:"one",anchor:"spec-record-one",verifiedDate:"2026-11-18"});
});
