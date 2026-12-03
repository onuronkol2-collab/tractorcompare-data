import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LOCALES} from "../src/lib/locales.ts";
import {
  CATALOG_FACET_COPY,CATALOG_MARKET_COPY,normalizedFacetState,matchesCatalogueFacet,
  compareCatalogueRows,VALID_POWER,VALID_YEAR,VALID_SORT,
} from "../src/lib/catalog-facets.mjs";

test("research-only catalogue filters are available and named in every supported locale",()=>{
  assert.deepEqual(Object.keys(CATALOG_FACET_COPY).sort(),[...LOCALES].sort());
  const keys=Object.keys(CATALOG_FACET_COPY.en);
  for(const code of LOCALES){
    const current=CATALOG_FACET_COPY[code];
    assert.deepEqual(Object.keys(current).sort(),[...keys].sort(),code);
    for(const key of keys)assert.ok(typeof current[key]==="string"&&current[key].length>1,code+" "+key);
    assert.doesNotMatch(Object.values(current).join(" "),/Buy now|Checkout|Satın al|Teklif al/i,
      "The directory is a tractor reference library, not a marketplace");
  }
});

test("facet values are strictly bounded to published brands and known choices",()=>{
  const brands=["Başak Traktör","John Deere"];
  const p=new URLSearchParams({
    brand:"Başak Traktör",power:"p51",year:"recent",market:"TR",sort:"powerDesc",unknown:"ignored"
  });
  assert.deepEqual(normalizedFacetState(p,brands),{
    brand:"Başak Traktör",power:"p51",year:"recent",market:"TR",sort:"powerDesc"
  });
  assert.deepEqual(normalizedFacetState(new URLSearchParams({
    brand:"Unpublished",power:"zero",year:"1900",market:"not-a-country",sort:"buy_now"
  }),brands),{brand:"",power:"",year:"",market:"",sort:"brand"});
  assert.deepEqual(VALID_POWER,["up50","p51","p101","over150"]);
  assert.deepEqual(VALID_YEAR,["recent","older"]);
  assert.deepEqual(VALID_SORT,["brand","newest","powerAsc","powerDesc"]);
});

test("strict power band boundaries do not invent horsepower or years",()=>{
  const make=(power,year)=>({brand:"TYM",power,year});
  for(const [power,expected] of [[50,"up50"],[50.1,"p51"],[100,"p51"],[100.1,"p101"],[150,"p101"],[150.1,"over150"]]){
    for(const name of VALID_POWER)
      assert.equal(matchesCatalogueFacet(make(power,2026),{power:name}),name===expected,power+" "+name);
  }
  assert.equal(matchesCatalogueFacet(make(null,2026),{power:"up50"}),false);
  assert.equal(matchesCatalogueFacet(make("",2026),{power:"up50"}),false);
  assert.equal(matchesCatalogueFacet(make("unknown",2026),{power:"up50"}),false);
  assert.equal(matchesCatalogueFacet(make(89,null),{year:"recent"}),false);
  assert.equal(matchesCatalogueFacet(make(89,""),{year:"recent"}),false);
  assert.equal(matchesCatalogueFacet(make(89,2019),{year:"older"}),true);
  assert.equal(matchesCatalogueFacet(make(89,2020),{year:"recent"}),true);
  assert.equal(matchesCatalogueFacet(make(89,2020),{brand:"TYM"}),true);
  assert.equal(matchesCatalogueFacet(make(89,2020),{brand:"CLAAS"}),false);
});

test("sort keeps missing technical values behind verified ones without deleting links",()=>{
  const records=[
    {name:"C",power:null,year:null},
    {name:"A",power:115,year:2019},
    {name:"B",power:70,year:2024}
  ];
  const asc=[...records].sort((a,b)=>compareCatalogueRows(a,b,"powerAsc"));
  assert.deepEqual(asc.map(x=>x.name),["B","A","C"]);
  const desc=[...records].sort((a,b)=>compareCatalogueRows(a,b,"powerDesc"));
  assert.deepEqual(desc.map(x=>x.name),["A","B","C"]);
  const newer=[...records].sort((a,b)=>compareCatalogueRows(a,b,"newest"));
  assert.deepEqual(newer.map(x=>x.name),["B","A","C"]);
});

test("catalogue stays a crawlable technical reference, even with a two-column research sidebar",()=>{
  const source=readFileSync(new URL("../src/components/TractorCatalog.astro",import.meta.url),"utf8");
  const compare=readFileSync(new URL("../src/components/TractorComparison.astro",import.meta.url),"utf8");
  const layout=readFileSync(new URL("../src/layouts/SiteLayout.astro",import.meta.url),"utf8");
  for(const selector of [
    'class="catalog-discovery-layout"','class="catalog-results-panel"',
    'id="catalog-facet-brand"','id="catalog-facet-power"',
    'id="catalog-facet-year"','id="catalog-facet-sort"',
    "matchesCatalogueFacet(rows[i],state)",
    'catalog.tractors.map((tractor)=><article',
    'href={detailPrefix+tractor.slug+"/"}',
    '<TractorPhoto tractor={tractor} lang={lang} mode="catalog" sprite slotSizes="auto, (max-width:540px) calc(100vw - 76px), (max-width:720px) 240px, (max-width:940px) 400px, 350px" />',
  ])assert.ok(source.includes(selector),selector);
  assert.match(source,/const nextPath=next.pathname\+next.search\+next.hash/);
  assert.match(source,/const routeChanged=nextPath!==location.pathname\+location.search\+location.hash/);
  assert.match(source,/if\(routeChanged\) history.replaceState\(history.state,"",nextPath\)/);
  assert.match(source,/tractorvs:route-state-changed/);
  assert.match(layout,/const canonicalUrl = indexingEnabled\s*\? new URL\(Astro.url.pathname, Astro.site!\)/);
  assert.match(layout,/href: new URL\(localizedPath\(locale, plainPath\), Astro.site!\)/);
  assert.match(compare,/const initiallySharedOnly=Astro.url.searchParams.get\("view"\)==="shared"/);
  assert.match(compare,/let commonOnly=initialRoute.view==="shared"/);
  assert.match(compare,/all\?\.setAttribute\("aria-pressed",String\(!commonOnly&&!differentOnly\)\)/);
  assert.match(compare,/shared\?\.setAttribute\("aria-pressed",String\(commonOnly\)\)/);
  assert.match(compare,/differentButton\?\.setAttribute\("aria-pressed",String\(differentOnly\)\)/);
  assert.match(compare,/if\(differentOnly\)url.searchParams.set\("view","different"\)/);
  assert.match(compare,/if\(commonOnly\)url.searchParams.set\("view","shared"\)/);
  assert.match(compare,/else url.searchParams.delete\("view"\)/);
  assert.match(source,/catalog-facet-panel\{position:sticky/);
  assert.doesNotMatch(source,/satın al|buy now|checkout|order tractor|seller listing/ig);
});


test("explicit market facet respects documented geographic scope and never hides default catalogue",()=>{
 for(const [market,country,expected] of [
  ["Turkey","TR",true],["Turkey","IN",false],["US","CA",false],["USA","US",true],
  ["North America","CA",true],["Europe","DE",true],["Europe","TR",false],
  ["Europe / Turkey (manufacturer 09/2023)","TR",true],["global","TR",false],
  [null,"TR",false],["unreviewed region","TR",false],["India (Swaraj target manufacturer data)","IN",true],
 ]){
  assert.equal(matchesCatalogueFacet({market},{market:country}),expected,market+" "+country);
  assert.equal(matchesCatalogueFacet({market},{market:""}),true);
 }
 for(const l of LOCALES){
  assert.ok(CATALOG_MARKET_COPY[l].label.length>1);
  assert.ok(CATALOG_MARKET_COPY[l].note.length>1);
 }
 const html=readFileSync(new URL("../src/components/TractorCatalog.astro",import.meta.url),"utf8");
 assert.match(html,/id="catalog-facet-market" aria-describedby="catalog-market-note"/);
 assert.match(html,/data-market=\{tractor.market\?\?""\}/);
 assert.match(html,/\["market",state.market\]/);
 assert.equal((html.match(/if\(marketFacet\)marketFacet.value="";/g)||[]).length,2);
});

test("empty catalogue recovery shares the filter reset and normalizes stale incoming URL state",()=>{
  const source=readFileSync(new URL("../src/components/TractorCatalog.astro",import.meta.url),"utf8");
  assert.match(source,/id="catalog-empty-reset" class="catalog-empty-reset" hidden/);
  assert.match(source,/facetReset\?\.addEventListener\("click",resetFilters\)/);
  assert.match(source,/emptyReset\?\.addEventListener\("click",resetFilters\)/);
  assert.match(source,/if\(!localBeforeMount && search && facetPanel && cards.length\) syncSearchURL\(search.value\)/);
  assert.match(source,/const restoreCatalogueRoute=\(\)=>\{\s*localBeforeMount=false;/);
  assert.match(source,/window.addEventListener\("popstate",restoreCatalogueRoute\)/);
  assert.match(source,/if\(search&&facetPanel&&cards.length\)syncSearchURL\(query\)/);
});


test("shared collation keeps the previous catalogue order, numeric ties and unknown values",()=>{
 const names=["Başak 2075","Basak 2075","Valtra N175","TYM T25","John Deere 5075E","三菱 MT","МТЗ 80","Sonalika 26",""];const rows=names.map((name,i)=>({name,power:i%3===0?null:80,year:i%3===0?null:2026}));
 for(const a of rows)for(const b of rows){
  const former=String(a.name||"").localeCompare(String(b.name||""),"en",{sensitivity:"base"});
  assert.equal(Math.sign(compareCatalogueRows(a,b,"brand")),Math.sign(former));
  if(a.power===b.power)assert.equal(Math.sign(compareCatalogueRows(a,b,"powerAsc")),Math.sign(former));
  if(a.year===b.year)assert.equal(Math.sign(compareCatalogueRows(a,b,"newest")),Math.sign(former));
 }
 const ordered=rows.slice().sort((a,b)=>compareCatalogueRows(a,b,"powerAsc"));
 assert.ok(ordered.slice(0,6).every(x=>x.power===80));assert.ok(ordered.slice(6).every(x=>x.power===null));
});
