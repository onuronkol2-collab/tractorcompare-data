import test from "node:test";
import assert from "node:assert/strict";
import {inspectSitemapHtml,inspectUnlistedBuiltPage,inspectCrawlerGuideLinks,inspectPriorityDiscovery} from "../scripts/verify-built-sitemap-html.mjs";
const origin="https://tractorvs.com";
const en=origin+"/guides/test/",tr=origin+"/tr/guides/test/";
const pages=new Set([en,tr]);
const base='<link rel="canonical" href="'+en+'"><link rel="alternate" hreflang="en" href="'+en+'"><link rel="alternate" hreflang="tr" href="'+tr+'"><link rel="alternate" hreflang="x-default" href="'+en+'">';
const doc=(head=base,lang="en")=>'<html lang="'+lang+'"><head>'+head+'</head><body><main><h1>Guide</h1></main></body></html>';
test("canonical sitemap HTML permits valid pages and ignores inert directives",()=>{
 assert.deepEqual(inspectSitemapHtml(doc(),en,pages),[]);
 assert.deepEqual(inspectSitemapHtml(doc(base+'<!-- <meta name="robots" content="noindex"> --><meta name="description" content="none">'),en,pages),[]);
});
test("blocks accidental noindex, googlebot none, and soft redirect on submitted URLs",()=>{
 for(const tag of ['<meta name="robots" content="noindex">','<meta content="none" name="googlebot">'])
  assert.ok(inspectSitemapHtml(doc(base+tag),en,pages).includes("index-blocked"));
 assert.ok(inspectSitemapHtml(doc(base+'<meta http-equiv="refresh" content="0; url=/">'),en,pages).includes("meta-refresh"));
});
test("blocks wrong/duplicate canonical, nonexistent or missing reciprocal locale, and wrong language",()=>{
 assert.ok(inspectSitemapHtml(doc(base+'<link rel="canonical" href="'+tr+'">'),en,pages).includes("wrong-or-duplicate-canonical"));
 assert.ok(inspectSitemapHtml(doc(base.replace('href="'+en+'"','href="'+tr+'"')),en,pages).includes("wrong-or-duplicate-canonical"));
 assert.ok(inspectSitemapHtml(doc(base),en,new Set([en])).includes("hreflang-tr"));
 assert.ok(inspectSitemapHtml(doc(base.replace('<link rel="alternate" hreflang="tr" href="'+tr+'">','')),en,pages).includes("hreflang-tr"));
 assert.ok(inspectSitemapHtml(doc(base,"de"),en,pages).includes("wrong-html-language"));
 assert.ok(inspectSitemapHtml(doc(base.replace('hreflang="x-default"','hreflang="de"')),en,pages).includes("wrong-x-default"));
});

test("reverse inventory detects omitted public routes without publishing legitimate exclusions",()=>{
 const hidden=origin+"/forum/pending/";
 const own='<link rel="canonical" href="'+hidden+'">';
 assert.deepEqual(inspectUnlistedBuiltPage(doc(own),hidden,pages),["unlisted-indexable-canonical"]);
 assert.deepEqual(inspectUnlistedBuiltPage(doc(own+'<meta name="robots" content="noindex">'),hidden,pages),[]);
 assert.deepEqual(inspectUnlistedBuiltPage(doc('<link rel="canonical" href="'+en+'">'),hidden,pages),[]);
 assert.deepEqual(inspectUnlistedBuiltPage(doc('<link rel="canonical" href="https://example.org/">'),hidden,pages),["unlisted-invalid-canonical-target"]);
 assert.deepEqual(inspectUnlistedBuiltPage(doc('<!-- '+own+' -->'),hidden,pages),["unlisted-missing-canonical"]);
});


test("AI navigation guide links require actual canonical HTML or sitemap membership",()=>{
 const inventory={pages:new Set([en,tr])};const children=[origin+"/image-sitemap.xml",origin+"/forum-sitemap.xml"];
 assert.deepEqual(inspectCrawlerGuideLinks("[Guide]("+en+")\n"+origin+"/sitemap-index.xml\n"+children[0],inventory,children),[]);
 for(const url of [origin+"/not-published/",origin+"/tr/guides/test/?q=x","https://other.example/"])assert.equal(inspectCrawlerGuideLinks("[Link]("+url+")",inventory,children).length,1);
});


test("priority discovery uses actual canonical pages and direct home anchors, not invented translations",()=>{
 const pages=new Set(),observed=new Map();
 for(const l of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const root=origin+(l==="en"?"/":"/"+l+"/");pages.add(root);
  const paths=["tractors/","brands/","compare/","articles/","farm-advisor/","guides/farm-cost-calculator/","guides/choosing-a-tractor/","reviews/basak-2075-bk/"];
  if(l==="en"||l==="tr")paths.push("guides/tractor-technical-terms/","guides/pto-and-power-take-off/");
  const targets=paths.map(p=>root+p);for(const u of targets)pages.add(u);observed.set(root,{targets});
 }
 assert.deepEqual(inspectPriorityDiscovery(pages,observed),[]);
 const pto=origin+"/tr/guides/pto-and-power-take-off/";
 observed.get(origin+"/tr/").targets=observed.get(origin+"/tr/").targets.filter(u=>u!==pto);
 assert.deepEqual(inspectPriorityDiscovery(pages,observed),["priority-home-link-missing: "+origin+"/tr/ -> "+pto]);
 pages.delete(pto);assert.deepEqual(inspectPriorityDiscovery(pages,observed),["priority-page-missing: "+pto]);
});

test("built and reverse sitemap checks agree on real body robots meta versus inert examples",()=>{
 const blocked=doc().replace("<main>",'<main><meta content="none" name="googlebot">');
 assert.ok(inspectSitemapHtml(blocked,en,pages).includes("index-blocked"));
 const inert=doc().replace("<main>",'<main><template><meta name="robots" content="noindex"></template><!-- <meta name="robots" content="noindex"> -->');
 assert.deepEqual(inspectSitemapHtml(inert,en,pages),[]);
});

test("public sitemap pages detect snippet or Bing grounding restrictions, not inert examples",()=>{
 for(const [tag,issue] of [['<meta name="bingbot" content="NOINDEX">',"bing-index"],['<meta name="googlebot" content="max-snippet: 0">',"google-snippet"],['<meta name="robots" content="nosnippet">',"bing-snippet"],['<meta name="bingbot" content="nocache">',"bing-grounding"]]){
  assert.ok(inspectSitemapHtml(doc(base+tag),en,pages).includes("public-search-"+issue));
  assert.ok(inspectSitemapHtml(doc().replace("<main>","<main>"+tag),en,pages).includes("public-search-"+issue));
  assert.deepEqual(inspectSitemapHtml(doc(base+"<!-- "+tag+" -->"),en,pages),[]);
 }
});

test("commented heads and fake document tags cannot substitute for actual canonical metadata",()=>{
 const normal=doc();
 const fakeHead='<!--<head>'+base+'</head>-->';
 const missing=normal.replace("<head>"+base+"</head>",fakeHead+"<head></head>");
 assert.ok(inspectSitemapHtml(missing,en,pages).includes("wrong-or-duplicate-canonical"));
 const forgedLanguage=normal.replace('<html lang="en">','<!-- <html lang="en"> --><html lang="tr">');
 assert.ok(inspectSitemapHtml(forgedLanguage,en,pages).includes("wrong-html-language"));
 assert.deepEqual(inspectSitemapHtml(normal.replace("<head>",fakeHead+"<head>"),en,pages),[]);
 assert.ok(inspectSitemapHtml(normal.replace("</head>","</head><head></head>"),en,pages).includes("duplicate-head"));
});
test("real body refresh and noindex restrictions cannot be concealed by benign head markup",()=>{
 const refresh=doc().replace("<main>",'<main><meta http-equiv="refresh" content="0; url=/">');
 assert.ok(inspectSitemapHtml(refresh,en,pages).includes("meta-refresh"));
 const url=origin+"/unlisted/",hidden=doc('<link rel="canonical" href="'+en+'">');
 const fake=hidden.replace("<head>",'<!-- <head><meta name="robots" content="noindex"></head> --><head>');
 assert.deepEqual(inspectUnlistedBuiltPage(fake,url,pages),[]);
 const omitted=doc('<link rel="canonical" href="'+url+'">').replace("<head>",'<!-- <head><meta name="robots" content="noindex"></head> --><head>');
 assert.deepEqual(inspectUnlistedBuiltPage(omitted,url,pages),["unlisted-indexable-canonical"]);
 assert.deepEqual(inspectUnlistedBuiltPage(hidden.replace("<main>",'<main><meta http-equiv="refresh" content="0">'),url,pages),["unlisted-meta-refresh-review"]);
});
