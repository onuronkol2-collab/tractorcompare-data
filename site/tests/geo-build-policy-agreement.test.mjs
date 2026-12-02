import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectHomeGeoMarkup,inspectGeoCrawlerPolicy} from "../scripts/home-geo-evidence.mjs";
import {PUBLIC_ORIGIN} from "../src/lib/public-indexing-policy.mjs";
import {PUBLIC_LOCALE_TAGS} from "../scripts/verify-published-site-inventory.mjs";
const root=PUBLIC_ORIGIN+"/";
function page(lang,indexable){
 const url=root+(lang==="en"?"":lang+"/");
 const nodes=[
  {"@type":"Organization","@id":root+"#organization",name:"TractorVS",url:root,logo:root+"images/tractorvs-organization-logo.svg"},
  {"@type":"WebSite","@id":root+"#website",name:"TractorVS",url:root,publisher:{"@id":root+"#organization"}},
  {"@type":"WebPage","@id":url+"#webpage",url,inLanguage:PUBLIC_LOCALE_TAGS[lang],isPartOf:{"@id":root+"#website"},about:{"@id":root+"#organization"}}
 ];
 const links='<link rel="canonical" href="'+url+'">'+Object.entries(PUBLIC_LOCALE_TAGS).map(([l,t])=>'<link rel="alternate" hreflang="'+t+'" href="'+root+(l==="en"?"":l+"/")+'">').join("")+'<link rel="alternate" hreflang="x-default" href="'+root+'">';
 const graph='<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@graph":nodes})+'</script>';
 return '<html lang="'+PUBLIC_LOCALE_TAGS[lang]+'"><head><meta name="robots" content="'+(indexable?"index,follow,max-image-preview:large":"noindex,nofollow")+'">'+(indexable?links+graph:"")+'</head><body><main>Home</main></body></html>';
}
test("all ten home locales accept the exact canonical graph or a truly inert preview, not a mixture",()=>{
 for(const lang of Object.keys(PUBLIC_LOCALE_TAGS)){
  const pub=page(lang,true),preview=page(lang,false);
  assert.deepEqual(inspectHomeGeoMarkup(pub,lang,true),[]);
  assert.deepEqual(inspectHomeGeoMarkup(preview,lang,false),[]);
  assert.ok(inspectHomeGeoMarkup(pub,lang,false).includes("preview-jsonld"));
  assert.ok(inspectHomeGeoMarkup(preview,lang,true).includes("home-Organization-count"));
  assert.ok(inspectHomeGeoMarkup(pub.replace("#organization","#bad"),lang,true).includes("home-publisher-identity"));
  assert.ok(inspectHomeGeoMarkup(pub.replace("</head>",'</head><meta name="googlebot" content="noindex">'),lang,true).includes("home-indexability"));
  assert.ok(inspectHomeGeoMarkup(preview.replace("</main>",'<script type="application/ld+json">{}</script></main>'),lang,false).includes("preview-jsonld"));
 }
});
test("grouped search crawler directives are evaluated without changing the production policy",()=>{
 const robots="User-agent: *\nAllow: /\n\nUser-agent: OAI-SearchBot\nUser-agent: Claude-SearchBot\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: "+root+"sitemap-index.xml\n";
 assert.deepEqual(inspectGeoCrawlerPolicy(robots,true),[]);
 assert.deepEqual(inspectGeoCrawlerPolicy("User-agent: *\nDisallow: /\n",false),[]);
 assert.ok(inspectGeoCrawlerPolicy(robots,false).length);
 assert.ok(inspectGeoCrawlerPolicy(robots.replace("User-agent: PerplexityBot\n",""),true).includes("crawler-policy-perplexitybot"));
});
test("CI exercises off-origin denial and canonical metadata without altering production or private data policy",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const wf=read("../.github/workflows/site-build.yml"),fixture=read("scripts/verify-nominal-catalogue-preview.mjs");
 assert.match(wf,/SITE_URL: https:\/\/tractorvs\.example[\s\S]*?PUBLIC_INDEXING_ENABLED: "true"[\s\S]*?verify-geo-build\.mjs noindex/);
 assert.match(wf,/node site\/scripts\/verify-nominal-catalogue-preview\.mjs/);
 assert.doesNotMatch(wf,/SITE_URL: https:\/\/tractorvs\.com/);
 assert.match(fixture,/JSON\.stringify\(candidates\)===JSON\.stringify\(syntheticRows\(\)\)/);
 assert.match(fixture,/if\(origin===PUBLIC_ORIGIN\)assert/);
 assert.match(fixture,/finally\{rmSync\(scratch,\{recursive:true,force:true\}\);\}/);
 assert.match(fixture,/const dist=join\(scratch,"build-"\+i\)/);
 assert.match(fixture,/Unexpected network request during isolated catalogue preview/);
});
