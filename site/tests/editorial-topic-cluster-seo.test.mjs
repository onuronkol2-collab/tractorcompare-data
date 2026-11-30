import test from "node:test";
import assert from "node:assert/strict";
import {copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifyCrawlerGuide} from "../scripts/verify-crawler-guide.mjs";
import {localizedPath,LOCALES} from "../src/lib/locales.ts";
import {editorialHubTranslation} from "../src/lib/editorial-hub-i18n.ts";
import {enrichReviewedGuideOrganization} from "../src/lib/editorial-organization.mjs";

const file=(path)=>readFileSync(new URL("../src/"+path,import.meta.url),"utf8");

test("each real article links back to an existing, locale-specific editorial hub",()=>{
 const pages=[
  ["components/TractorSelectionGuide.astro",10],
  ["components/Basak2075Review.astro",10],
  ["components/TractorGlossary.astro",2],
  ["components/TractorTechnicalDeepDive.astro",2]
 ];
 for(const [path,count] of pages){
  const s=file(path);
  assert.match(s,/const editorialPath=localizedPath\(lang,"\/articles\/"\)/,path);
  assert.match(s,/href=\{editorialPath\}/,path);
  assert.match(s,/BreadcrumbList/,path);
  assert.match(s,/new URL\(editorialPath,/,path);
  assert.ok(count===10? !s.includes('availableLocales={["en","tr"]}') : s.includes('availableLocales={["en","tr"]}'),
    "Only actually translated full articles should have ten-language hreflang: "+path);
 }
 for(const lang of LOCALES){
  const page=localizedPath(lang,"/articles/");
  assert.equal(page,lang==="en"?"/articles/":"/"+lang+"/articles/");
  const label=editorialHubTranslation(lang)?.hub ?? (lang==="tr"?"Makaleler":"Articles");
  assert.ok(label.trim().length>=2,lang+" hub label");
 }
});

test("article breadcrumbs represent the real Home > Articles > Guide/Review hierarchy",()=>{
 const guide=file("components/TractorSelectionGuide.astro");
 const review=file("components/Basak2075Review.astro");
 const glossary=file("components/TractorGlossary.astro");
 const dive=file("components/TractorTechnicalDeepDive.astro");
 assert.match(guide,/position:2,name:editorialName/);
 assert.match(guide,/position:3,name:copy\.h1/);
 assert.match(review,/position:2,name:editorialName/);
 assert.match(review,/position:3,name:title/);
 assert.match(glossary,/"position":2,"name":tr\?"Makaleler":"Articles"/);
 assert.match(glossary,/"position":3,"name":tr\?"Traktör teknik terimleri":"Tractor technical terms"/);
 assert.match(dive,/position:2,name:tr\?"Makaleler":"Articles"/);
 assert.match(dive,/position:3,name:tr\?"Traktör teknik terimleri":"Tractor technical terms"/);
 assert.match(dive,/position:4,name:headline/);
});

test("GEO citation schema repeats exactly the real source links already visible to readers",()=>{
 const dive=file("components/TractorTechnicalDeepDive.astro");
 const expected=[
  "https://tractortestlab.unl.edu/",
  "https://www.oecd.org/en/topics/tractors.html",
  "https://eur-lex.europa.eu/eli/reg/2019/405/oj/eng",
  "https://www.dlg.org/en/magazin/survey-tests/tractor-model-descriptions-no-standardised-information",
  "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9",
  "https://admin.basaktraktor.com.tr/upload/4c2bf423-d9a1-4ffc-aa6b-1f0188c313aa-2075%20BK.pdf",
  "https://www.hse.gov.uk/agriculture/topics/machinery/fluid.htm",
  "https://www.hse.gov.uk/agriculture/topics/machinery/safe-use-1.htm"
 ];
 for(const url of expected){
  const count=dive.split(url).length-1;
  assert.equal(count,2,"citation and human-visible link must both exist: "+url);
 }
 assert.match(dive,/citation:citedDocuments/);
 assert.match(dive,/hasPowerStandards\?\[/);
 assert.doesNotMatch(dive,/FAQPage|AggregateRating|fabricatedReviews/);
 assert.match(dive,/dateModified:editedOn/);
});

test("the crawler guide describes actual editorial coverage when published", () => {
  const source = new URL("../public/llms.txt", import.meta.url);
  verifyCrawlerGuide(source, source);
});

test("omitting crawler navigation is valid but a broken publication is rejected", t => {
  const dir = mkdtempSync(join(tmpdir(), "tractorvs-crawler-guide-"));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const source = join(dir, "source.txt");
  const built = join(dir, "built.txt");
  assert.doesNotThrow(() => verifyCrawlerGuide(source, built));

  writeFileSync(built, "old content");
  assert.throws(() => verifyCrawlerGuide(source, built), /Stale llms\.txt/);
  writeFileSync(source, "new content");
  assert.throws(() => verifyCrawlerGuide(source, built), /differs from its source/);
  rmSync(built);
  assert.throws(() => verifyCrawlerGuide(source, built), /missing from the build/);
  copyFileSync(source, built);
  assert.throws(() => verifyCrawlerGuide(source, built), /Missing from llms\.txt/);
});

test("sourced manufacturer hp notation is not silently equated with metric PS",()=>{
 const article=readFileSync(new URL("../src/lib/tractor-technical-deep-dives.ts",import.meta.url),"utf8");
 const component=file("components/TractorTechnicalDeepDive.astro");
 // NIST: one metric PS is about 735.4988 W, while a mechanical hp is about 745.6999 W.
 assert.ok(Math.abs((53000/735.4988)-72.1)<0.1);
 assert.ok(Math.abs((53000/745.6999)-71.1)<0.1);
 assert.match(article,/53 kW \/ 72 hp/);
 assert.match(article,/72,1 metrik PS/);
 assert.match(article,/71,1 mekanik hp/);
 assert.match(article,/72\.1 metric PS/);
 assert.match(article,/71\.1 mechanical hp/);
 assert.match(article,/Do not silently treat the maker/);
 assert.match(article,/üreticinin ‘hp’ etiketini/);
 assert.match(component,/hasEditorialUpdate \? "2026-11-22" : "2026-11-20"/);
 assert.match(component,/22 Kasım 2026/);
 assert.match(component,/22 November 2026/);
 assert.match(component,/hasPowerStandards\?\[/);
});


test("PTO safe-stop source includes neutral controls and remaining energy isolation in both published languages",()=>{
 const article=file("lib/tractor-technical-deep-dives.ts");
 const component=file("components/TractorTechnicalDeepDive.astro");
 const hub=file("components/EditorialHub.astro");
 assert.match(article,/place the controls in neutral and switch off the PTO drive/);
 assert.match(article,/isolating any remaining energy sources/);
 assert.match(article,/kumandaları boş konuma alın ve PTO tahrikini kapatın/);
 assert.match(article,/Kalan enerji kaynaklarını güvenli biçimde ayırmak/);
 assert.match(component,/hasPtoSafety \? "2026-11-27"/);
 assert.match(hub,/path:"\/guides\/pto-and-power-take-off\/",checked:"2026-11-27"/);
});

test("model evidence panel reuses the prepared results and retains a direct rendering fallback",()=>{
 const detail=file("components/TractorDetail.astro");const panel=file("components/TractorIntelligencePanel.astro");
 assert.match(detail,/prepared=\{\{evidence:intelligenceEvidence,variants:intelligenceVariants,differences:intelligenceDifferences\}\}/);
 assert.match(panel,/prepared\?\.evidence\?\?passport\(tractor\)/);
 assert.match(panel,/prepared\?\.variants\?\?exactVariants\(tractor,tractors\)/);
 assert.match(panel,/prepared\?\.differences\?\?evidenceDifferences\(evidence\)/);
});

test("first model intelligence rollout preserves the existing non-pilot rendering and excludes held families",()=>{
 const detail=file("components/TractorDetail.astro");
 assert.ok(detail.includes("f.enabled!==false&&f.models.some(m=>m.id===tractor.tractor_id)"));
 assert.ok(detail.includes("intelligencePilot ? reviewedFamilyFor(tractor, intelligenceCatalog) : null"));
 assert.ok(detail.includes("preparedFamily ? passport(tractor) : []"));
 assert.ok(detail.includes("{preparedFamily && <ReviewedFamilyComparison"));
 assert.ok(detail.includes("preparedFamily&&(tractor.variant||tractor.market||tractor.model_year)"));
 assert.ok(detail.includes("preparedFamily ? brandCollectionForModel(tractor,intelligenceCatalog) : null"));
});


test("qualified pilot models retain their evidence passport even without a duplicate variant or conflicting metric",()=>{
 const detail=file("components/TractorDetail.astro");
 assert.ok(detail.includes("{preparedFamily && intelligenceEvidence.length > 0 && <TractorIntelligencePanel"));
 assert.ok(detail.includes("preparedFamily ? passport(tractor) : []"));
});


test("technical guide and glossary use the same identified first-party Organization as the home page",()=>{
 for(const path of ["components/TractorGlossary.astro","components/Basak2075Review.astro"]){
  const s=file(path);
  assert.ok(s.includes('const organizationId=organizationUrl+"#organization";'),path);
  assert.ok(s.includes('"@type":"Organization","@id":organizationId,name:"TractorVS",url:organizationUrl'),path);
  assert.ok(s.includes('logo:new URL("/images/tractorvs-organization-logo.svg",organizationUrl).toString()'),path);
  assert.match(s,/"?author"?:\{"@id":organizationId\}/,path);
  assert.match(s,/"?publisher"?:\{"@id":organizationId\}/,path);
  assert.equal(s.split('"@type":"Organization"').length-1,1,path);
  assert.ok(s.includes(path.includes("DeepDive")||path.includes("Glossary")?'availableLocales={["en","tr"]}':"availableLocales={LOCALES}"),path);
 }
});

test("reviewed guide metadata enriches exact existing organization without modifying pinned editorial source or citations",()=>{
 const org={"@type":"Organization",name:"TractorVS"};
 const article={"@type":"TechArticle","@id":"https://tractorvs.com/guides/pto-and-power-take-off/#article",author:org,publisher:org,citation:["https://www.oecd.org/en/topics/tractors.html"],dateModified:"2026-11-27"};
 const data={"@context":"https://schema.org","@graph":[article,{"@type":"WebPage","@id":"page"}]};
 const before=JSON.stringify(data);
 for(const path of ["/guides/choosing-a-tractor/","/guides/pto-and-power-take-off/","/guides/tractor-engine-power-and-torque/","/guides/tractor-hydraulic-lift-explained/"]){
  const result=enrichReviewedGuideOrganization(path,data,"https://tractorvs.com");
  assert.deepEqual(result["@graph"][0],{"@type":"Organization","@id":"https://tractorvs.com/#organization",name:"TractorVS",url:"https://tractorvs.com/",logo:"https://tractorvs.com/images/tractorvs-organization-logo.svg"});
  assert.deepEqual(result["@graph"][1],{...article,author:{"@id":"https://tractorvs.com/#organization"},publisher:{"@id":"https://tractorvs.com/#organization"}});
  assert.equal(enrichReviewedGuideOrganization(path,result,"https://tractorvs.com"),result);
 }
 assert.equal(JSON.stringify(data),before);
 assert.equal(enrichReviewedGuideOrganization("/forum/",data,"https://tractorvs.com"),data);
 const external={...data,"@graph":[{...article,author:{"@type":"Person",name:"External author"}}]};
 assert.equal(enrichReviewedGuideOrganization("/guides/choosing-a-tractor/",external,"https://tractorvs.com"),external);
 assert.match(file("layouts/SiteLayout.astro"),/enrichReviewedGuideOrganization\(unlocalizedPath\(Astro.url.pathname\), structuredData,/);
});
