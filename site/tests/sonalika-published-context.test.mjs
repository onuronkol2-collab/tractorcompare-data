import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LOCALES} from "../src/lib/locales.ts";
import {officialManufacturerSourceUrl} from "../src/lib/catalog.ts";
import {modelSeoMetadata} from "../src/lib/model-seo.ts";
import {modelEvidenceAnswers} from "../src/lib/model-evidence-answers.ts";
import {REVIEWED_SONALIKA_CATEGORIES,reviewedSonalikaCategory} from "../src/lib/sonalika-category-evidence.ts";
import {hasInternationalSonalikaContext,isSonalikaExportSourceNote,SONALIKA_EXPORT_COPY,EXPORT_PRODUCT_SOURCE_PREFIX} from "../src/lib/sonalika-context-i18n.ts";

const official = {
 source_type:"official_product_page",
 source_url:"https://international.sonalika.com/product/sonalika-20/",
 evidence_text:"Sonalika International, 20: HP Category = 20 hp",
 verified_at:"2026-11-18T16:12:00Z",
};
function fixture(entry){
 const {evidence_marker,value,...fields}=entry;
 return { ...fields,brand_name:"Sonalika",slug:"sonalika-fixture",horsepower:null,
  specifications:[{...fields,canonical_key:"engine_hp_category",evidence_text:evidence_marker,verified_at:"2026-11-18T16:12:00Z"}]};
}
const tractor=fixture(REVIEWED_SONALIKA_CATEGORIES.find(e=>e.model_name==="20"&&e.market==="global"));

test("exact manufacturer domain is accepted only with verified, model-specific evidence",()=>{
 assert.equal(officialManufacturerSourceUrl(official,"Sonalika"),official.source_url);
 const bad=[
  "https://international.sonalika.com.evil.example/product/sonalika-20/",
  "https://international.sonalika.com@evil.example/product/sonalika-20/",
  "http://international.sonalika.com/product/sonalika-20/",
  "https://sonalika.com/product/sonalika-20/",
  "https://example.com/product/sonalika-20/"
 ];
 for(const source_url of bad)
  assert.equal(officialManufacturerSourceUrl({...official,source_url},"Sonalika"),null,source_url);
 assert.equal(officialManufacturerSourceUrl({...official,verified_at:null},"Sonalika"),null);
 assert.equal(officialManufacturerSourceUrl({...official,evidence_text:null},"Sonalika"),null);
 assert.equal(officialManufacturerSourceUrl({...official,source_type:"dealer_listing"},"Sonalika"),null);
 assert.equal(officialManufacturerSourceUrl(official,"Another Brand"),null);
});

test("manufacturer HP category is not mislabeled as tested rated engine or PTO power",()=>{
 assert.equal(hasInternationalSonalikaContext(tractor),true);
 assert.equal(hasInternationalSonalikaContext({...tractor,brand_name:"Another Brand"}),false);
 for(const lang of LOCALES){
  const copy=SONALIKA_EXPORT_COPY[lang];
  assert.ok(copy?.heading.length>12&&copy?.note.length>60&&copy?.hpLabel.length>5);
  const seo=modelSeoMetadata(tractor,lang);
  assert.ok(seo.description.includes(copy.hpDescription(20)),lang+" must display qualified HP category");
  assert.ok(seo.description.includes("Sonalika 20"));
  assert.ok(seo.description.length>80);
  assert.ok(copy.hpDescription(20).includes("20"),lang);
 }
});

test("translated single source uncertainty notice preserves raw evidence only in database",()=>{
 assert.equal(isSonalikaExportSourceNote(EXPORT_PRODUCT_SOURCE_PREFIX+" Country, 2WD/4WD..."),true);
 assert.equal(isSonalikaExportSourceNote("Official ISO drawbar test"),false);
 const detail=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 assert.match(detail,/isSonalikaExport\s*&&\s*<aside/);
 assert.match(detail,/sonalikaCopy\.heading/);
 assert.match(detail,/sonalikaCopy\.note/);
 assert.match(detail,/isSonalikaExportSourceNote\(spec\.measurement_standard\)/);
 assert.match(detail,/sonalikaCopy\.hpLabel/);
});

test("all 29 published identities use the exact source row across ten locales, without measured HP",()=>{
 assert.equal(REVIEWED_SONALIKA_CATEGORIES.length,29);
 assert.equal(REVIEWED_SONALIKA_CATEGORIES.filter(e=>e.market==="India").length,12);
 for(const row of REVIEWED_SONALIKA_CATEGORIES){
  const model=fixture(row);
  assert.equal(hasInternationalSonalikaContext(model),row.market!=="India");
  for(const lang of LOCALES){
   const answer=reviewedSonalikaCategory(model,lang);
   assert.equal(answer?.value,row.value);
   assert.equal(answer?.sourceUrl,row.source_url);
   assert.ok(modelSeoMetadata(model,lang).description.includes(answer.answer));
   assert.ok(modelEvidenceAnswers(model,lang).some(x=>x.id==="manufacturer-power-category"&&x.sourceUrl===row.source_url));
  }
  assert.equal(reviewedSonalikaCategory({...model,market:"unknown"},"en"),null);
  assert.equal(reviewedSonalikaCategory({...model,specifications:[]},"en"),null);
  assert.equal(reviewedSonalikaCategory({...model,specifications:[...model.specifications,...model.specifications]},"en"),null);
  for(const patch of [{spec_value:"999"},{source_url:"https://example.org/"},{verified_at:null},{evidence_text:"wrong"},{rated_rpm:2200}]){
   assert.equal(reviewedSonalikaCategory({...model,specifications:[{...model.specifications[0],...patch}]},"en"),null);
  }
 }
});
test("legacy headline HP cannot override a documented manufacturer category",()=>{
 const model={...tractor,horsepower:999};
 assert.equal(reviewedSonalikaCategory(model,"en")?.value,20);
 assert.ok(!modelSeoMetadata(model,"en").description.includes("999 HP"));
});
