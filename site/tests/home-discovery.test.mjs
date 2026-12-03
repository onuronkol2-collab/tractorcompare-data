import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES } from "../src/lib/locales.ts";
import { HOME_DISCOVERY, homeDiscoveryText } from "../src/lib/home-discovery-ui.ts";

const read=(path)=>readFileSync(new URL("../src/"+path,import.meta.url),"utf8");
const home=read("components/HomeExperience.astro");
const catalog=read("components/TractorCatalog.astro");
const css=read("styles/home-experience.css");
const global=read("styles/global.css");
const english=read("pages/index.astro");
const turkish=read("pages/tr/index.astro");
const other=read("components/HomeLocalized.astro");

test("every new UX label has 10 deliberate translations",()=>{
  assert.equal(LOCALES.length,10);
  for (const [key,translations] of Object.entries(HOME_DISCOVERY)){
    assert.equal(translations.length,LOCALES.length,key+" count");
    for(const [index,text] of translations.entries()){
      assert.ok(typeof text==="string"&&text.trim().length>0,key+" language "+LOCALES[index]);
      assert.equal(homeDiscoveryText(LOCALES[index],key),text);
    }
  }
});
test("all 10 homepages share one task-first design and retain SEO descriptions",()=>{
  for(const file of [english,turkish,other])assert.match(file,/<HomeExperience/);
  assert.match(english,/Tractor Specifications & Model Comparisons/);
  assert.match(turkish,/Traktör Karşılaştırma ve Teknik Özellikler/);
  assert.match(other,/seoDesc/);
  for(const section of ['id="platform"','id="data"','id="approach"']){
    assert.ok(home.includes(section),section);
  }
  assert.match(home,/<h1 id="home-heading">/);
  assert.match(home,/<form class="home-find" action=\{catalogUrl\} method="get" role="search">/);
  assert.match(home,/name="q" type="search"/);
  assert.match(home,/href=\{compareUrl\}/);
  assert.match(home,/href=\{advisorUrl\}/);
  assert.match(home,/href=\{detailBase \+ tractor.slug \+ "\/"\}/);
  assert.match(home,/getPublicCatalog\(\)/);
  assert.doesNotMatch(home,/Math\.random|fake|hardcodedCount|aggregateRating|offers:/i);
});
test("every locale homepage discovers only real published brand collection routes",()=>{
  assert.match(home,/import \{listedBrandCollections\} from "\.\.\/lib\/brand-discovery-pilot\.mjs"/);
  assert.match(home,/const publishedBrandGuides=listedBrandCollections\(catalogue\.tractors\);/);
  assert.doesNotMatch(home,/const publishedBrandGuides=\(lang/);
  assert.match(home,/<nav class="home-brand-row home-brand-guides"/);
  assert.match(home,/href=\{localizedPath\(lang,"\/brands\/"\+brand\.slug\+"\/"\)\}/);
  assert.match(home,/publishedBrandGuides\.length > 0/);
  for(const path of ["pages/brands/[slug].astro","pages/tr/brands/[slug].astro","pages/[locale]/brands/[slug].astro"]){
    assert.match(read(path),/listedBrandCollections\(catalog\.tractors\)/);
  }
  assert.match(read("pages/[locale]/brands/[slug].astro"),/NEW_LOCALES\.flatMap/);
  assert.match(home,/const homeBrandCopy=brandDirectoryText\(lang\)/);
  assert.match(home,/homeBrandCopy\[0\]/);
  assert.match(home,/homeBrandCopy\[10\]/);
});
test("homepage prefers followable canonical brand pages and preserves safe fallback search",()=>{
  assert.match(home,/new Map\(publishedBrandGuides\.map\(brand=>\[brand\.name,brand\]\)\)/);
  const start=home.indexOf("const collection=homeBrandCollections.get(brand);");
  assert.ok(start>=0);
  const branch=home.slice(start,home.indexOf("})}",start));
  assert.match(branch,/return collection \? \(/);
  assert.match(branch,/href=\{localizedPath\(lang,"\/brands\/"\+collection\.slug\+"\/"\)\}>/);
  assert.match(branch,/href=\{catalogUrl \+ "\?q=" \+ encodeURIComponent\(brand\)\} rel="nofollow">/);
  assert.equal((branch.match(/rel="nofollow"/g)||[]).length,1);
});

test("homepage model/brand searches are actually used to filter catalogue",()=>{
  assert.match(home,/encodeURIComponent\(brand\)/);
  assert.match(catalog,/const requested = cleanPublicSearchQuery\(singleQueryValue\(new URLSearchParams\(window\.location\.search\),"q",isPublicQueryText\)\);/);
  assert.match(catalog,/filterCatalog\(requested\)/);
  assert.match(catalog,/card\.hidden = !match/);
  assert.match(catalog,/id="catalog-no-results" role="status"/);
});
test("search, mobile cards and keyboard interaction have responsive styles",()=>{
  assert.match(css,/\.home-search-row \{ position: relative;/);
  assert.match(css,/@media \(max-width:620px\)/);
  assert.match(css,/@media \(max-width:800px\)/);
  assert.match(css,/\.home-search-row button:focus-visible/);
  assert.match(css,/\.home-action-card:focus-visible/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(global,/@media\(max-width:1150px\)/);
  assert.match(global,/\.catalog-toolbar input \{ min-height: 50px; font-size: 16px;/);
});

test("homepage autocomplete appears beneath search and supports keyboard",()=>{
  assert.match(home,/role="combobox" aria-autocomplete="list" aria-expanded="false"/);
  assert.match(home,/id="home-search-results" role="listbox"/);
  assert.match(home,/role="status" aria-live="polite"/);
  assert.match(home,/suggestionPayload/);
  assert.match(home,/findTractorSuggestions\(models,query,7\)/);
  assert.match(home,/matches\.slice\(0,6\)/);
  assert.match(home,/option.href = model.url/);
  assert.match(home,/event.key === "ArrowDown"/);
  assert.match(home,/event.key === "ArrowUp"/);
  assert.match(home,/event.key === "Escape"/);
  assert.match(home,/event.key === "Enter"/);
  assert.match(css,/\.home-search-results\[hidden\] \{ display: none; \}/);
  assert.match(css,/\.home-search-option:focus-visible/);
});


test("home hero editorial links directly to the two published glossary locales",()=>{
  assert.match(home,/const glossaryUrl = \(lang==="tr" \|\| lang==="en"\)/);
  assert.match(home,/href=\{glossaryUrl\}/);
  assert.match(home,/class="home-editorial-resource"/);
  assert.match(home,/lang==="tr"\?"Traktör teknik terimleri ve parçaları":"Tractor technical terms and parts"/);
  assert.match(css,/\.home-editorial-resource \.home-outline-link:focus-visible/);
});


test("homepage search preserves IME entry, touch scrolling and meaningful option identity",()=>{
 assert.match(home,/compositionstart/);
 assert.match(home,/compositionend/);
 assert.match(home,/event instanceof InputEvent && event.isComposing/);
 assert.match(home,/if \(composing \|\| event.isComposing/);
 assert.match(home,/event.pointerType === "mouse" && selectedIndex !== index\) select\(index,false\)/);
 assert.match(home,/if \(reveal\) chosen.scrollIntoView/);
 assert.match(home,/aria-describedby="home-search-hint"/);
 assert.match(home,/id="home-search-empty" hidden/);
 assert.match(home,/<p aria-hidden="true">\{d\(lang,"suggestionsNone"\)\}<\/p>/);
 assert.match(home,/<button type="button" data-home-edit-search>/);
 assert.doesNotMatch(home,/id="home-search-empty"[^>]*aria-hidden="true"/);
 assert.match(home,/close\(\);\s*emptyMessage.hidden = false;\s*status.textContent = labels.noResults/);
 assert.doesNotMatch(home,/popup.appendChild\(empty\)/);
 assert.doesNotMatch(css,/-webkit-line-clamp: 2/);
 assert.match(css,/\.home-search-empty-inline\[hidden\] \{ display: none; \}/);
 assert.match(css,/48dvh/);
});


test("homepage prioritizes four real research tasks directly inside the hero",()=>{
 const start=home.indexOf('<section class="home-task-panel"');
 assert.ok(start>=0);
 const panel=home.slice(start,home.indexOf("</section>",start));
 assert.match(panel,/aria-labelledby="home-choices-title"/);
 assert.equal((panel.match(/<a class="home-action-card/g)||[]).length,4);
 assert.match(panel,/href=\{catalogUrl\}/);
 assert.match(panel,/href=\{compareUrl\}/);
 assert.match(panel,/href=\{advisorUrl\}/);
 assert.match(panel,/href=\{localizedPath\(lang,"\/guides\/farm-cost-calculator\/"\)\}/);
 assert.doesNotMatch(home,/class="home-tractor-art"|<section class="home-choices"/);
 assert.ok(home.indexOf('class="home-find"')<home.indexOf('class="home-task-panel"'));
 assert.ok(home.indexOf('class="home-task-panel"')<home.indexOf('class="home-models"'));
 assert.match(home,/const count = catalogue\.tractors\.length/);
 assert.match(home,/\{homeNumber\.format\(count\)\}/);
 assert.match(home,/\{homeNumber\.format\(brandCounts\.size\)\}/);
 assert.match(home,/new Intl\.NumberFormat\(LOCALE_TAGS\[lang\]\)/);
 assert.match(home,/<TractorPhoto tractor=\{tractor\}/);
 assert.equal(HOME_DISCOVERY.costCardBody.length,10);
 assert.match(css,/\.home-task-panel \.home-action-grid/);
 assert.match(css,/grid-template-columns: auto minmax\(0,1fr\) auto/);
});


test("PTO discovery links only to the existing English and Turkish guide editions",()=>{
 assert.ok(home.includes('const ptoGuideUrl = glossaryUrl ? localizedPath(lang, "/guides/pto-and-power-take-off/") : null'));
 assert.ok(home.includes('{ptoGuideUrl && <div class="home-editorial-resource">'));
 assert.ok(home.includes('href={ptoGuideUrl}'));
});


test("homepage surfaces existing reviewed model comparisons only when the full current evidence gate passes",()=>{
  assert.match(home,/import \{reviewedFamilies,reviewedFamilyFor,reviewedFamilyPairLinks\} from "\.\.\/lib\/reviewed-family-comparisons\.ts"/);
  assert.match(home,/const featuredFamilySlugs=\["ls-j27","tafe-compact","valtra-n","steyr-impuls"\]/);
  assert.match(home,/item\.slug===slug&&item\.enabled!==false/);
  assert.match(home,/item\.tractor_id===family\.models\[0\]\?\.id/);
  assert.match(home,/model&&reviewedFamilyFor\(model,catalogue\.tractors\)/);
  assert.match(home,/return reviewed&&model \? \[\{\.\.\.reviewed,comparisonLinks:reviewedFamilyPairLinks\(reviewed,model\.tractor_id,lang\)\}\] : \[\]/);
  const start=home.indexOf('{homeReviewedFamilies.map(');
  assert.ok(start>=0);
  const rendered=home.slice(start,home.indexOf('{powerGroups.length',start));
  assert.match(rendered,/aria-label=\{family\.copy\[lang\]\[0\]\}/);
  assert.match(rendered,/href=\{detailBase \+ model\.slug \+ "\/"\}/);
  const canonical=rendered.slice(0,rendered.indexOf('{comparisonLinks&&'));
  assert.doesNotMatch(canonical,/nofollow|\?left=|\?q=/);
  assert.match(rendered,/comparisonLinks\.links\.map\(pair=><a href=\{pair\.href\} rel="nofollow">/);
  assert.match(rendered,/\{pair\.label\}/);
  assert.match(rendered,/aria-label=\{comparisonLinks\.heading\}/);
  assert.match(read("components/TractorDetail.astro"),/preparedFamily && <ReviewedFamilyComparison/);
});
