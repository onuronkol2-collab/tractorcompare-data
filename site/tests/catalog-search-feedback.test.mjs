import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LOCALES,LOCALE_TAGS} from "../src/lib/locales.ts";
import {formatResultCount} from "../src/lib/committed-search.mjs";
import {CATALOG_FILTER_COPY} from "../src/lib/catalog-brand-index.mjs";
const catalog=readFileSync(new URL("../src/components/TractorCatalog.astro",import.meta.url),"utf8");

test("ten complete published-only catalogue feedback translations",()=>{
 assert.deepEqual(Object.keys(CATALOG_FILTER_COPY),[...LOCALES]);
 for(const lang of LOCALES){
  const {shown,clear}=CATALOG_FILTER_COPY[lang];
  assert.ok(shown.includes("{visible}") && shown.includes("{total}"),lang+" placeholders");
  assert.ok(clear.trim().length>3,lang+" clear");
  const number=new Intl.NumberFormat(LOCALE_TAGS[lang]);
  const rendered=formatResultCount(shown,5,12379,lang);
  assert.equal(rendered,shown.replace("{visible}",number.format(5)).replace("{total}",number.format(12379)));
  assert.ok(rendered.includes(number.format(5)));
  assert.ok(rendered.includes(number.format(12379)));
  assert.equal(formatResultCount(shown,0,0,lang),shown.replace("{visible}",number.format(0)).replace("{total}",number.format(0)));
 }
});

test("published model links remain server-rendered and the accessible search count is factual",()=>{
 assert.match(catalog,/catalog\.tractors\.map\(\(tractor\)=>/);
 assert.match(catalog,/href=\{detailPrefix\+tractor\.slug\+"\/"\}/);
 assert.match(catalog,/id="tractor-search" type="search"/);
 assert.match(catalog,/aria-controls="tractor-card-grid"/);
 assert.match(catalog,/id="catalog-visible-count" role="status" aria-live="polite"/);
 assert.match(catalog,/data-count-template=\{filterCopy\.shown\}/);
 assert.equal([...catalog.matchAll(/formatResultCount\(filterCopy\.shown,catalog\.tractors\.length,catalog\.tractors\.length,lang\)/g)].length,2);
 assert.match(catalog,/formatResultCount\(visibleCount\.dataset\.countTemplate\|\|"",visible,cards\.length,document\.documentElement\.lang\)/);
 assert.match(catalog,/if \(match\) visible\+\+/);
 assert.match(catalog,/id="catalog-search-clear" type="button" hidden/);
 assert.match(catalog,/if \(clearSearch && clearSearch.hidden !== !normalized\) clearSearch\.hidden = !normalized/);
 assert.match(catalog,/filterCatalog\(""\)/);
 assert.match(catalog,/clearQueryFromURL\(\)/);
 assert.doesNotMatch(catalog,/const modelCount = [0-9]+|fakeResults|AI-generated result count/i);
});

test("search remains same-page filtering and synchronizes shareable q across language choices",()=>{
 assert.match(catalog,/normalizeTractorQuery\(cleanPublicSearchQuery\(query\)\)/);
 assert.match(catalog,/card\.hidden = !match/);
 assert.match(catalog,/next\.searchParams\.set\("q",query\)/);
 assert.match(catalog,/next\.searchParams\.delete\("q"\)/);
 assert.match(catalog,/const syncSearchURL = \(raw: string, preserveLocalQuery = false\)/);
 assert.match(catalog,/\[data-language-choice\]/);
 assert.match(catalog,/destination\.searchParams\.set\("q",query\)/);
 assert.match(catalog,/history\.replaceState\(history\.state/);
 assert.match(catalog,/singleQueryValue\(new URLSearchParams\(window\.location\.search\),"q",isPublicQueryText\)/);
 assert.match(catalog,/const empty = visible === 0/);
 assert.match(catalog,/if \(noResults && noResults.hidden === empty\) noResults\.hidden = !empty/);
 assert.match(catalog,/if\(visibleCount.textContent!==countText\) visibleCount.textContent=countText/);
 assert.match(catalog,/search\.focus\(\)/);
 assert.match(catalog,/button\[hidden\] \{display:none\}/);
});

test("explicit market-price country survives locale changes without consent tracking or automatic URL leakage",()=>{
 assert.match(catalog,/countryAwareCatalogUrl\(window\.location\.href,selected/);
 assert.match(catalog,/countryAwareCatalogUrl\(link\.href,selected/);
 assert.match(catalog,/fromUrl=singleQueryValue\(countryParams,"country"\)/);
 assert.match(catalog,/allowedCountries\.includes\(fromUrl\)/);
 assert.match(catalog,/manuallySelected=true;\s*refresh\(fromUrl as MarketCountry\)/);
 assert.match(catalog,/if\(geo && allowedCountries.includes\(geo.country\|\|""\)\)/);
 assert.match(catalog,/if\(!manuallySelected\)refresh\(automaticCountry\)/);
 assert.match(catalog,/addEventListener\("popstate",restorePricingCountry\)/);
 assert.match(catalog,/addEventListener\("popstate",restoreCatalogueRoute\)/);
 assert.match(catalog,/history\.replaceState\(history\.state/);
 assert.doesNotMatch(catalog,/localStorage|sessionStorage|document\.cookie/);
});
