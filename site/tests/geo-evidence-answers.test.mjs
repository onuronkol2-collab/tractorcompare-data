import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {modelEvidenceAnswers} from "../src/lib/model-evidence-answers.ts";
import {modelStructuredData} from "../src/lib/model-seo.ts";
import {LOCALES,NEW_LOCALES,LOCALE_TAGS} from "../src/lib/locales.ts";
import {MODEL_ANSWER_UI,modelAnswerMethodLocale} from "../src/lib/model-evidence-answer-i18n.ts";

const base={
 tractor_id:"4f83ab62-0000-0000-0000-000000000000",
 slug:"mccormick-x5-120-4f83ab62",
 brand_name:"McCormick",
 model_name:"X5.120",
 variant:"Stage V, EU",
 market:"Europe",model_year:null,horsepower:null,brand_country:"Italy",
 brand_website_url:null,engine:null,transmission:null,drivetrain:null,weight_kg:null,
 specifications:[]
};
const source="https://www.mccormick-tractors.com/catalog.pdf";
function spec(key,value,unit,extra={}){
 return {spec_id:key,canonical_key:key,spec_name:key,
  spec_value:value,unit,comparison_class:"engine",
  measurement_standard:null,rated_rpm:null,
  evidence_text:"Manufacturer specification table for exact model",verified_at:"2026-11-18T12:00:00Z",
  source_url:source,source_publisher:"McCormick",source_type:"manufacturer_specification",
  source_accessed_at:null,spec_source_priority:100,...extra};
}
test("GEO direct answers explain only sourced, verified exact model fields",()=>{
 const tractor={...base,specifications:[
  spec("engine_rated_power","114","hp"),spec("wheelbase_mm","2355","mm"),
  spec("fuel_tank_capacity","150","l")
 ]};
 const tr=modelEvidenceAnswers(tractor,"tr");
 const en=modelEvidenceAnswers(tractor,"en");
 assert.equal(tr.length,3);
 assert.equal(en.length,3);
 assert.ok(tr[0].answer.includes("114 HP"));
 assert.ok(en[0].answer.includes("114 hp"));
 assert.ok(tr[1].answer.includes("2.355 mm"));
 assert.ok(en[1].answer.includes("2,355 mm"));
 assert.ok(tr.every(a=>a.sourceUrl===source&&a.sourceType==="manufacturer"));
 assert.ok(tr.some(a=>a.guidePath==="/guides/tractor-engine-power-and-torque/"));
 assert.ok(tr.every(a=>!a.answer.includes("NaN")&&!a.answer.includes("undefined")));
});
test("never fabricate numbers from arbitrary summary fields or unverified evidence",()=>{
 const tractor={...base,horsepower:130,specifications:[
  spec("engine_rated_power","130","hp",{source_url:null}),
  spec("wheelbase_mm","2355","mm",{verified_at:null}),
  spec("fuel_tank_capacity","150","l",{evidence_text:null}),
  spec("pto_power_hp","100","hp",{source_type:"some_unknown_source"})
 ]};
 assert.deepEqual(modelEvidenceAnswers(tractor,"tr"),[]);
});
test("conflicting verified values and incomparable standards fail closed",()=>{
 const model={...base,specifications:[
  spec("engine_rated_power","114","hp"),
  spec("engine_rated_power","120","hp"),
  spec("wheelbase_mm","2355","mm",{measurement_standard:"At wheel centres"}),
  spec("wheelbase_mm","2355","mm",{measurement_standard:"Different measurement"}),
  spec("fuel_tank_capacity","150","l")
 ]};
 const answers=modelEvidenceAnswers(model,"tr");
 assert.equal(answers.length,1);
 assert.equal(answers[0].id,"fuel");
});
test("avoid interpreting kW as horsepower, PTO output as engine power, or ranges as exact values",()=>{
 const model={...base,specifications:[
  spec("engine_rated_power","75","kW"),
  spec("pto_power_hp","100-120","hp"),
  spec("wheelbase_mm","2355","cm"),
  spec("fuel_tank_capacity","100/150","l")
 ]};
 assert.deepEqual(modelEvidenceAnswers(model,"en"),[]);
});
test("Model schema citations match real reviewed source URLs, not invented offers or ratings",()=>{
 const tractor={...base,specifications:[spec("wheelbase_mm","2355","mm")]};
 const data=modelStructuredData(tractor,"en","https://tractorvs.example");
 const graph=data["@graph"];
 const page=graph[0];
 assert.ok(page.citation?.includes(source));
 assert.deepEqual(page.citation,graph[2].subjectOf?.map(s=>s.url));
 assert.ok(!graph.some(part=>["Product","Vehicle","FAQPage"].includes(part["@type"])));
 const empty=modelStructuredData({...tractor,specifications:[spec("wheelbase_mm","2355","mm",{source_url:null})]},"en","https://tractorvs.example");
 assert.equal(empty["@graph"][0].citation,undefined);
});
test("visible model answers and public sources are part of server-rendered HTML template",()=>{
 const html=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 assert.match(html,/modelEvidenceAnswers\(safeEvidenceTractor,lang\)/);
 assert.match(html,/specifications:tractor\.specifications\.filter\(spec=>!isUnresolvedComparisonSpec\(tractor,spec\)\)/);
 assert.match(html,/class="model-evidence-answers"/);
 assert.match(html,/item\.question/);
 assert.match(html,/item\.answer/);
 assert.match(html,/href=\{item\.sourceUrl\}/);
 assert.match(html,/const answerItems=modelEvidenceAnswers\(safeEvidenceTractor,lang\)/);
 assert.match(html,/localizedPath\(answerMethodLocale,"\/methodology\/"\)/);
 assert.match(html,/hreflang=\{lang==="en"\|\|lang==="tr"\?undefined:answerMethodLocale\}/);
 assert.doesNotMatch(html,/\"@type\":\"FAQPage\"/);
});

test("source-backed engine displacement and rear hitch lift add useful, qualified AI answers",()=>{
 const model={...base,specifications:[
  spec("engine_displacement","3.6","L"),
  spec("rear_lift_capacity_kg","4500","kg",{measurement_standard:"with assistor rams"})
 ]};
 const en=modelEvidenceAnswers(model,"en");
 const tr=modelEvidenceAnswers(model,"tr");
 assert.deepEqual(en.map(a=>a.id),["engine-displacement","rear-hitch-lift"]);
 assert.deepEqual(tr.map(a=>a.id),["engine-displacement","rear-hitch-lift"]);
 assert.match(en[0].answer,/3.6 litres/);
 assert.match(tr[1].answer,/4.500 kg/);
 assert.match(en[1].answer,/measurement point and fitted equipment/);
 assert.ok(en.every(a=>a.sourceUrl===source&&a.sourceType==="manufacturer"));
});

test("exact engine displacement conversion does not weaken conflicting lift and unsupported source guards",()=>{
 const model={...base,specifications:[
  spec("engine_displacement","3600","cc"),
  spec("rear_lift_capacity_kg","4500","kg"),
  spec("rear_lift_capacity_kg","5500","kg",{spec_id:"conflicting"}),
  spec("hydraulic_lift_capacity","4000","kg",{source_url:null})
 ]};
 assert.deepEqual(modelEvidenceAnswers(model,"en").map(a=>a.id),["engine-displacement"]);
 assert.match(modelEvidenceAnswers(model,"en")[0].answer,/3.6 litres/);
 const wrong={...base,specifications:[
  spec("engine_displacement","3.6","kW"),
  spec("rear_lift_capacity_kg","4500","daN")
 ]};
 assert.deepEqual(modelEvidenceAnswers(wrong,"tr"),[]);
});

test("new GEO fields do not crowd out previously verified wheelbase and fuel answers",()=>{
 const model={...base,specifications:[
  spec("engine_rated_power","114","hp"),
  spec("pto_power_hp","89","hp"),
  spec("engine_displacement","3.6","L"),
  spec("rear_lift_capacity_kg","4500","kg"),
  spec("wheelbase_mm","2355","mm"),
  spec("fuel_tank_capacity","135","L")
 ]};
 const answers=modelEvidenceAnswers(model,"tr");
 assert.deepEqual(answers.map(x=>x.id),[
  "rated-power","pto-power","engine-displacement","rear-hitch-lift","wheelbase","fuel"
 ]);
 assert.ok(answers.every(x=>x.sourceUrl===source));
});

test("manufacturer HTML product pages are labelled sources, not presumed documents",()=>{
 const detail=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 const index=readFileSync(new URL("../src/lib/model-source-index.ts",import.meta.url),"utf8");
 assert.equal(MODEL_ANSWER_UI.en.manufacturer,"Manufacturer source");
 assert.equal(MODEL_ANSWER_UI.tr.manufacturer,"Üretici kaynağı");
 assert.match(detail,/answerCopy\.manufacturer/);
 assert.doesNotMatch(detail,/Manufacturer document|Üretici belgesi/);
 assert.match(index,/official: "Manufacturer source"/);
 assert.match(index,/official: "Üretici kaynağı"/);
 assert.match(detail,/href=\{item\.sourceUrl\}/);
});

test("preserve long measurement conditions and distinguish test speeds",()=>{
 const note="Lift measured at the link ends with the optional assist cylinders fitted, at the specified hydraulic pressure.";
 const lift=spec("rear_lift_capacity_kg","12000","kg",{measurement_standard:note});
 const engine=spec("engine_rated_power","114","hp",{rated_rpm:2200});
 const answers=modelEvidenceAnswers({...base,specifications:[engine,lift]},"tr");
 assert.equal(answers[0].measurementNote,"2.200 dev/dk");
 assert.equal(answers[1].measurementNote,note);
 assert.equal(answers[1].guidePath,"/guides/tractor-hydraulic-lift-explained/");
 for(const other of [{...engine,rated_rpm:1800},{...engine,spec_value:"110-114"}]){
   assert.deepEqual(modelEvidenceAnswers({...base,specifications:[engine,other]},"en"),[]);
 }
});

test("every locale renders the same six source-qualified facts, not translated measurement units",()=>{
 const model={...base,specifications:[
  spec("engine_rated_power","114","hp",{rated_rpm:2200}),
  spec("pto_power_hp","89","hp"),spec("engine_displacement","3.6","L"),
  spec("rear_lift_capacity_kg","4500","kg",{measurement_standard:"with assistor rams"}),
  spec("wheelbase_mm","2355","mm"),spec("fuel_tank_capacity","135","L")
 ]};
 const expected=modelEvidenceAnswers(model,"en").map(({id,sourceUrl,sourceType})=>({id,sourceUrl,sourceType}));
 for(const locale of LOCALES){
  const answers=modelEvidenceAnswers(model,locale);
  assert.deepEqual(answers.map(({id,sourceUrl,sourceType})=>({id,sourceUrl,sourceType})),expected,locale);
  assert.ok(Object.values(MODEL_ANSWER_UI[locale]).every(s=>s.trim()),locale);
  assert.ok(answers.every(a=>a.question.includes("McCormick X5.120")&&!/\{[nv]\}|undefined|NaN/.test(a.answer+a.question)),locale);
  assert.match(answers[0].answer,/114 (?:HP|hp)/);
  const fmt=new Intl.NumberFormat(LOCALE_TAGS[locale],{maximumFractionDigits:2});
  assert.ok(answers[2].answer.includes(fmt.format(3.6)),locale);
  assert.ok(answers[0].measurementNote.includes(fmt.format(2200)),locale);
  assert.ok((answers[3].measurementNote||answers[3].answer).includes("with assistor rams"),locale);
  if(NEW_LOCALES.includes(locale)){
   assert.ok(answers.every(a=>a.guidePath===null),locale+" cannot link to an unpublished localized guide");
   assert.notEqual(answers[0].question,modelEvidenceAnswers(model,"en")[0].question,locale);
   assert.equal(modelAnswerMethodLocale(locale),"en");
  }
 }
 assert.equal(modelAnswerMethodLocale("tr"),"tr");
});
test("search-demand pilot: LS J27 GEAR and HST stay distinct in German with original source units",()=>{
 const source="https://www.lstractor.com/en/product/tractor/tractor_J";
 const rows=[spec("engine_power","27","HP",{source_url:source,source_type:"official_product_page",measurement_standard:"J27 GEAR factory specification"}),spec("fuel_tank_capacity","25","L",{source_url:source,source_type:"official_product_page"}),spec("wheelbase","1500","mm",{source_url:source,source_type:"official_product_page"}),spec("rear_lift_capacity","650","kgf",{source_url:source,source_type:"official_product_page"})];
 const model={...base,brand_name:"LS Tractor",model_name:"J27",variant:"GEAR",specifications:rows};
 const answers=modelEvidenceAnswers(model,"de");
 assert.deepEqual(answers.map(a=>a.id),["rated-power","wheelbase","fuel"]);
 assert.match(answers[0].question,/J27 \(GEAR\)/);assert.match(answers[0].answer,/27 HP/);
 assert.equal(answers[0].measurementNote,"J27 GEAR factory specification");
 assert.ok(answers.every(a=>a.sourceUrl===source));
 const hst=modelEvidenceAnswers({...model,variant:"HST",specifications:rows.map(s=>({...s,measurement_standard:s.measurement_standard?.replace("GEAR","HST")}))},"de");
 assert.match(hst[0].question,/J27 \(HST\)/);
 assert.notEqual(hst[0].question,answers[0].question);
});
test("search-demand pilot: Swaraj 735 FE Hindi answer uses verified lift, wheelbase and fuel, not power class",()=>{
 const source="https://www.swarajtractors.com/swaraj-735-fe-tractor";
 const official={source_url:source,source_type:"official_product_specification"};
 const model={...base,brand_name:"Swaraj",model_name:"735 FE",variant:null,market:"India",horsepower:40,specifications:[
  spec("engine_power","31-40","HP",official),spec("engine_displacement","2734","cm3",official),
  spec("rear_lift_capacity","1650","kg",official),spec("wheelbase_mm","2090","mm",official),spec("fuel_tank_capacity","47","L",official)
 ]};
 const answers=modelEvidenceAnswers(model,"hi");
 assert.deepEqual(answers.map(a=>a.id),["engine-displacement","rear-hitch-lift","wheelbase","fuel"]);
 assert.ok(answers.every(a=>a.question.includes("Swaraj 735 FE")&&a.sourceUrl===source));
 assert.match(answers.find(a=>a.id==="rear-hitch-lift").answer,/1,650 kg/);
 assert.ok(!answers.some(a=>a.id==="rated-power"));
});
test("all locales keep the existing fail-closed evidence gate",()=>{
 const model={...base,specifications:[spec("engine_rated_power","114","hp"),spec("engine_rated_power","115","hp"),spec("fuel_tank_capacity","150","L",{verified_at:null}),spec("rear_lift_capacity","5000","kgf"),spec("engine_displacement","3600","cu in"),spec("wheelbase_mm","2355","mm",{source_url:"https://unreviewed.example/model"})]};
 for(const locale of LOCALES)assert.deepEqual(modelEvidenceAnswers(model,locale),[],locale);
});

test("English and Turkish preserve evidence formatting and guide links while distinguishing variants",()=>{
 const model={...base,variant:"4WD",specifications:[
  spec("engine_rated_power","114","hp",{rated_rpm:2200,measurement_standard:"ECE R120"}),
  spec("wheelbase_mm","2355","mm")
 ]};
 for(const locale of ["en","tr"]){
  const answers=modelEvidenceAnswers(model,locale);
  const unqualified=modelEvidenceAnswers({...model,variant:null},locale);
  assert.notEqual(answers[0].question,unqualified[0].question);
  assert.ok(answers.every(a=>a.question.includes("4WD")&&a.answer.includes("McCormick X5.120 (4WD)")));
  assert.deepEqual(answers.map(a=>a.sourceUrl),unqualified.map(a=>a.sourceUrl));
  assert.equal(answers[0].guidePath,"/guides/tractor-engine-power-and-torque/");
  assert.equal(answers[0].measurementNote,locale==="en"?"2,200 rpm":"2.200 dev/dk");
  assert.match(answers[0].answer,/ECE R120/);
 }
});


test("all ten locales preserve exact model, short variant and recorded scope in direct answers",()=>{
 const model={...base,variant:"GEAR",market:"Europe",model_year:2024,specifications:[spec("fuel_tank_capacity","150","L")]};
 for(const locale of LOCALES){
  const a=modelEvidenceAnswers(model,locale)[0];
  assert.ok(a.question.includes("McCormick X5.120 (GEAR)")&&a.answer.includes("McCormick X5.120 (GEAR)"),locale);
  assert.ok(a.question.includes("2024")&&a.answer.includes("2024"),locale);
  const other=modelEvidenceAnswers({...model,variant:"HST",market:"US",model_year:2025},locale)[0];
  assert.notEqual(a.question,other.question,locale);
  assert.notEqual(a.answer,other.answer,locale);
  assert.equal(a.sourceUrl,other.sourceUrl,locale);
  const absent=modelEvidenceAnswers({...model,variant:null,market:null,model_year:null},locale)[0];
  assert.ok(!absent.question.includes("GEAR")&&!absent.answer.includes("2024"),locale);
  const unsafe=modelEvidenceAnswers({...model,variant:"<script>",market:"a\nb",model_year:null},locale)[0];
  assert.ok(!unsafe.question.includes("<script>")&&!unsafe.answer.includes("a\nb"),locale);
 }
});


test("six additional exact technical fields retain the original six in all ten locales",()=>{
 const rows=[spec("engine_rated_power","114","hp"),spec("pto_power_hp","89","hp"),spec("engine_displacement","3.6","L"),spec("rear_lift_capacity_kg","4500","kg"),spec("wheelbase_mm","2355","mm"),spec("fuel_tank_capacity","135","L"),spec("engine_cylinders","4",null),spec("hydraulic_main_flow","70","L/min",{measurement_standard:"at rated engine speed",rated_rpm:2200}),spec("hydraulic_implement_flow","55","lpm"),spec("hydraulic_total_flow","95","L/min"),spec("hydraulic_steering_flow","25","L/min"),spec("ground_clearance","450","mm",{measurement_standard:"under rear axle"})];
 const expected=["rated-power","pto-power","engine-displacement","rear-hitch-lift","wheelbase","fuel","engine-cylinders","hydraulic-main-flow","hydraulic-implement-flow","hydraulic-total-flow","hydraulic-steering-flow","ground-clearance"];
 for(const lang of LOCALES){
  const out=modelEvidenceAnswers({...base,specifications:rows},lang);
  assert.deepEqual(out.map(x=>x.id),expected,lang);
  assert.ok(out.every(x=>x.sourceUrl===source&&x.question.includes("McCormick X5.120")&&x.answer.includes("McCormick X5.120")&&!/\\{[nv]\\}|undefined|NaN/.test(x.answer+x.question)),lang);
  assert.match(out[7].measurementNote,/at rated engine speed/);
  assert.match(out[11].measurementNote,/under rear axle/);
  assert.equal(new Set(out.slice(6).map(x=>x.question)).size,6);
  assert.ok(out.slice(6).every(x=>x.guidePath===null));
 }
});
test("additional answer evidence rejects wrong units, fractional counts, ranges, optional or distinct measurement keys",()=>{
 const bad=[spec("engine_cylinders","3.5","count"),spec("hydraulic_main_flow","70","gpm"),spec("hydraulic_implement_flow","50-70","L/min"),spec("hydraulic_total_flow","100","L",{measurement_standard:"reservoir"}),spec("hydraulic_steering_flow","25","L/min",{evidence_text:null}),spec("ground_clearance","45","cm"),spec("ground_clearance_rear","450","mm"),spec("hydraulic_pump_optional_flow","80","L/min")];
 for(const lang of LOCALES)assert.deepEqual(modelEvidenceAnswers({...base,specifications:bad},lang),[],lang);
 const valid=spec("hydraulic_main_flow","70","L/min");
 for(const other of [spec("hydraulic_main_flow","80","L/min"),spec("hydraulic_main_flow","70","L/min",{rated_rpm:2100}),spec("hydraulic_main_flow","70","L/min",{measurement_standard:"optional pump"})]){
  assert.deepEqual(modelEvidenceAnswers({...base,specifications:[valid,other]},"en"),[]);
 }
 assert.deepEqual(modelEvidenceAnswers({...base,specifications:[valid,spec("hydraulic_total_flow","100","L/min"),spec("hydraulic_steering_flow","30","L/min")]},"en").map(a=>a.id),["hydraulic-main-flow","hydraulic-total-flow","hydraulic-steering-flow"]);
});


test("catalogue-observed units preserve US gallons and inches, and Turkish adet remains a count",()=>{
 const rows=[spec("engine_cylinders","3","adet"),spec("hydraulic_main_flow","18.5","US gpm"),spec("hydraulic_implement_flow","15","US gal/min"),spec("ground_clearance","14.2","in")];
 for(const lang of LOCALES){
  const answers=modelEvidenceAnswers({...base,specifications:rows},lang);
  assert.deepEqual(answers.map(a=>a.id),["engine-cylinders","hydraulic-main-flow","hydraulic-implement-flow","ground-clearance"],lang);
  assert.ok(answers[1].answer.includes("US gal/min")&&answers[2].answer.includes("US gal/min"),lang);
  assert.ok(answers[3].answer.includes(" in")&&!answers[3].answer.includes(" mm"),lang);
  assert.ok(answers.every(a=>!a.answer.includes("{u}")),lang);
 }
 assert.deepEqual(modelEvidenceAnswers({...base,specifications:[spec("hydraulic_main_flow","18.5","US gpm"),spec("hydraulic_main_flow","18.5","L/min")]},"en"),[]);
 assert.deepEqual(modelEvidenceAnswers({...base,specifications:[spec("ground_clearance","14","in"),spec("ground_clearance","14","mm")]},"en"),[]);
 assert.deepEqual(modelEvidenceAnswers({...base,specifications:[spec("hydraulic_main_flow","20","gpm")]},"en"),[]);
});

// Conversion is exact and only for the engine-displacement field.
test("all ten languages preserve exact cubic centimetre precision and source provenance",()=>{
 const row=spec("engine_displacement","2734","cm³");
 for(const locale of LOCALES){
  const a=modelEvidenceAnswers({...base,specifications:[row]},locale)[0];
  const f=new Intl.NumberFormat(LOCALE_TAGS[locale],{maximumFractionDigits:5});
  assert.equal(a.id,"engine-displacement");assert.ok(a.answer.includes(f.format(2.734)),locale);
  assert.equal(a.sourceUrl,source);assert.match(a.measurementNote,/cm³/);
 }
 assert.equal(modelEvidenceAnswers({...base,specifications:[row,spec("engine_displacement_l","2.734","L")]}, "en").length,1,"exactly equivalent original units are not a contradiction");
 assert.equal(modelEvidenceAnswers({...base,specifications:[spec("engine_displacement","3600","cc"),spec("engine_displacement_l","3.6","L")]}, "en").length,1);
 for(const bad of [{...row,spec_value:"2735"},{...row,measurement_standard:"Different configuration"},{...row,verified_at:null},{...row,source_url:"https://unreviewed.example/model"}])assert.deepEqual(modelEvidenceAnswers({...base,specifications:[row,bad]},"en"),[]);
});

test("known unresolved manufacturer displacement never becomes a direct answer or snippet",async()=>{
 const {nominalManufacturerSnippet}=await import("../src/lib/model-evidence-answers.ts");
 const m={...base,brand_name:"Antonio Carraro",model_name:"TIGRE 3800 F",variant:"Stage V",specifications:[spec("engine_displacement","1331","cc",{source_url:"https://www.antoniocarraro.it/it/catalogo/tigre-3800-f"})]};
 for(const lang of LOCALES){assert.equal(nominalManufacturerSnippet(m,lang),null);assert.deepEqual(modelEvidenceAnswers(m,lang),[]);}
});

test("malformed cubic centimetres never fall back to litres",()=>{
 for(const unit of ["cc","cm3","cm³"])for(const value of ["2.734","2,734","3.12345","0.5","25.5"]){
  assert.deepEqual(modelEvidenceAnswers({...base,specifications:[spec("engine_displacement",value,unit)]},"en"),[]);
 }
});
test("a source describing a power category cannot produce a measured engine answer",()=>{
 const row=spec("engine_power","40","hp",{evidence_text:"Engine HP category 31–40"});
 for(const lang of LOCALES)assert.deepEqual(modelEvidenceAnswers({...base,specifications:[row]},lang),[]);
});


test("exact STEYR 6440 cylinder conflict cannot enter direct answers even when callers pass raw rows",()=>{
 const source_url="https://cnhi-p-001-delivery.sitecorecontenthub.cloud/api/public/content/5f70203baa834372905d759fe9fd706f?v=fc8d3927";
 const model={...base,tractor_id:"d9af6dd9-6768-4d0b-8484-0b537250874b",brand_name:"Steyr",model_name:"6440 CERVUS CVT",variant:"CERVUS CVT",market:"International (STEYR 2025 brochure)",model_year:null};
 for(const value of ["6","8"])for(const lang of LOCALES){
  const row=spec("engine_cylinders",value,"cylinders",{source_url,source_publisher:"Steyr"});
  assert.equal(modelEvidenceAnswers({...model,specifications:[row]},lang).some(a=>a.id==="engine-cylinders"),false);
 }
 // Known unaffected model/measurement continues to work.
 assert.ok(modelEvidenceAnswers({...base,specifications:[spec("engine_cylinders","4","cylinders")]}, "en").some(a=>a.id==="engine-cylinders"));
});


test("source-reviewed Swaraj 735 FE power category is distinct from rated or PTO output in ten locales",()=>{
 const model={...base,tractor_id:"7c7b069f-e650-4e5b-9976-c8264d80cf5b",brand_name:"Swaraj",model_name:"735 FE",market:"India",variant:null,model_year:null,horsepower:40};
 const row=spec("engine_power_range","31-40","HP",{source_url:"https://www.swarajtractors.com/swaraj-735-fe-tractor",source_type:"official_product_specification",source_publisher:"Swaraj",evidence_text:"Swaraj 735 FE manufacturer CLASS range, not exact output"});
 for(const lang of LOCALES){const answers=modelEvidenceAnswers({...model,specifications:[row]},lang);assert.equal(answers.length,1);assert.equal(answers[0].id,"manufacturer-power-category");assert.match(answers[0].answer,/31–40 HP/);assert.equal(answers[0].sourceUrl,row.source_url);}
 for(const patch of [{spec_value:"40"},{spec_value:"31-45"},{unit:"kW"},{verified_at:null},{verified_at:"2099-01-01"},{source_url:"https://example.com/"},{evidence_text:"unsupported range"},{rated_rpm:2000}])assert.deepEqual(modelEvidenceAnswers({...model,specifications:[{...row,...patch}]},"en"),[]);
 for(const patch of [{market:"Europe"},{variant:"4WD"},{model_year:2026},{tractor_id:"other"}])assert.deepEqual(modelEvidenceAnswers({...model,...patch,specifications:[row]},"en"),[]);
 assert.deepEqual(modelEvidenceAnswers({...model,specifications:[row,{...row,spec_id:"other",spec_value:"41-45"}]},"en"),[]);
});


test("744 XT exact legacy source row yields a class rather than measured output in all locales",()=>{
 const model={...base,tractor_id:"c16bdd6d-be90-49d1-be80-43443be3743c",brand_name:"Swaraj",model_name:"744 XT",market:"India",variant:null,model_year:null,horsepower:null};
 const row={...spec("unused","46-50 HP",null),spec_id:"7fda0e60-e3bc-43e8-a2a1-3347361be258",canonical_key:null,spec_name:"Manufacturer power class (not exact rated HP)",measurement_standard:"India manufacturer 41-45/46-50 HP POWER CLASS: do not treat as exact model power.",rated_rpm:null,verified_at:"2026-11-13T17:02:58.519544+00:00",source_url:"https://www.swarajtractors.com/swaraj-744-xt",source_type:"manufacturer_specification",source_publisher:"Swaraj",evidence_text:"744 XT (2WD). Manufacturer CATEGORY, not precise rated/model horsepower."};
 for(const lang of LOCALES){const answers=modelEvidenceAnswers({...model,specifications:[row]},lang);assert.equal(answers.length,1,lang);assert.equal(answers[0].id,"manufacturer-power-category");assert.match(answers[0].answer,/46–50 HP/);assert.equal(answers[0].sourceUrl,row.source_url);}
 for(const patch of [{spec_id:"other"},{canonical_key:"engine_power"},{spec_value:"50"},{unit:"hp"},{measurement_standard:null},{rated_rpm:2000},{verified_at:"2099-01-01"},{source_type:"unreviewed"},{source_url:"https://unreviewed.example/"},{evidence_text:"744 XT"}])assert.equal(modelEvidenceAnswers({...model,specifications:[{...row,...patch}]},"en").some(a=>a.id==="manufacturer-power-category"),false);
 for(const patch of [{market:"Europe"},{variant:"4WD"},{model_year:2026},{tractor_id:"other"}])assert.equal(modelEvidenceAnswers({...model,...patch,specifications:[row]},"en").some(a=>a.id==="manufacturer-power-category"),false);
 assert.equal(modelEvidenceAnswers({...model,specifications:[row,{...row,spec_id:"duplicate"}]},"en").some(a=>a.id==="manufacturer-power-category"),false);
});

test("unverified, contradictory or malformed second rows suppress only the affected answer and snippet",async()=>{
 const {matchedHeadlinePowerSource,nominalManufacturerSnippet}=await import("../src/lib/model-evidence-answers.ts");
 const rated=spec("engine_rated_power","114","hp");
 const wheel=spec("wheelbase_mm","2355","mm");
 const tank=spec("fuel_tank_capacity","150","L");
 for(const patch of [{verified_at:null},{verified_at:"2026-02-30T10:00:00Z"},{verified_at:"2099-01-01T00:00:00Z"},{evidence_text:null},{source_url:"https://unreviewed.example/"},{unit:"kW"},{spec_value:"120"},{spec_id:"engine_rated_power"}]){
  const model={...base,horsepower:114,specifications:[rated,spec("engine_rated_power","114","hp",{spec_id:"another-rated",...patch}),wheel,tank]};
  assert.equal(matchedHeadlinePowerSource(model),null);
  for(const lang of LOCALES)assert.deepEqual(modelEvidenceAnswers(model,lang).map(a=>a.id),["wheelbase","fuel"]);
 }
 const model={...base,specifications:[tank,spec("fuel_tank_capacity","180","L",{spec_id:"unknown-tank",source_url:null})]};
 for(const lang of LOCALES)assert.equal(nominalManufacturerSnippet(model,lang),null);
});
test("answer record date and fragment belong to the selected source row, never a fabricated latest date",()=>{
 const first=spec("engine_displacement","2734","cc",{spec_id:"vol-1",verified_at:"2026-11-18T23:30:00-02:00"});
 const other=spec("engine_displacement_l","2.734","L",{spec_id:"vol-2",source_url:"https://www.mccormick-tractors.com/z.pdf",verified_at:"2026-11-25T00:00:00Z"});
 for(const lang of LOCALES){
  const a=modelEvidenceAnswers({...base,specifications:[first,other]},lang)[0];
  assert.equal(a.sourceUrl,first.source_url);
  assert.deepEqual(a.record,{id:"vol-1",anchor:"spec-record-vol-1",verifiedDate:"2026-11-19"});
 }
 assert.deepEqual(modelEvidenceAnswers({...base,specifications:[first,{...other,spec_id:"vol-1"}]},"en"),[]);
});


test("shared per-call anchor maps preserve the full-record duplicate gate, even for unrelated fields",async()=>{
 const {matchedHeadlinePowerSource,nominalManufacturerSnippet}=await import("../src/lib/model-evidence-answers.ts");
 const power=spec("engine_rated_power","114","hp",{spec_id:"power-record"});
 const tank=spec("fuel_tank_capacity","150","L",{spec_id:"tank-record"});
 const unrelated=spec("unknown_fixture_field","X",null,{spec_id:"unrelated-record"});
 const model={...base,horsepower:114,specifications:[power,tank,unrelated]};
 for(const lang of LOCALES){
  assert.deepEqual(modelEvidenceAnswers(model,lang).map(a=>a.id),["rated-power","fuel"]);
  assert.ok(nominalManufacturerSnippet(model,lang));
 }
 assert.ok(matchedHeadlinePowerSource(model));
 unrelated.spec_id=power.spec_id;
 assert.equal(matchedHeadlinePowerSource(model),null);
 for(const lang of LOCALES)assert.deepEqual(modelEvidenceAnswers(model,lang).map(a=>a.id),["fuel"]);
 unrelated.spec_id=tank.spec_id;
 for(const lang of LOCALES){
  assert.deepEqual(modelEvidenceAnswers(model,lang).map(a=>a.id),["rated-power"]);
  assert.equal(nominalManufacturerSnippet(model,lang),null);
 }
 unrelated.spec_id="unrelated-record";
 assert.ok(matchedHeadlinePowerSource(model));
 for(const lang of LOCALES)assert.equal(modelEvidenceAnswers(model,lang).length,2);
});
