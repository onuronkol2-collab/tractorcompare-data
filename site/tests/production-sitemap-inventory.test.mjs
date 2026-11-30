import {test} from "node:test";
import assert from "node:assert/strict";
import {parseProductionSitemapInventory,selectProductionSeoPages,REVIEWED_PAIR_PATHS,reviewedPairSitemapCoverage,FARM_TOOL_PATHS,farmToolSitemapCoverage,resolveProductionSeoMode,verifyProductionSeoCoverage,buildProductionSeoPageEvidence,productionSitemapChildren,canonicalSitemapRecords,sitemapCapacityReport,SITEMAP_LIMITS,validSitemapLastmod,inspectSitemapDates} from "../scripts/production-sitemap-inventory.mjs";
const BASE="https://tractorvs.com";
const langs=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
const fileNames=["sitemap-0.xml","forum-sitemap.xml","image-sitemap.xml"];
const page=path=>BASE+path;
const urlset=(urls,withImages=false)=>'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+urls.map(u=>'<url><loc>'+u+'</loc>'+(withImages?'<image:image><image:loc>'+BASE+'/assets/photo.jpg</image:loc></image:image>':'')+'</url>').join("")+'</urlset>';
function fixture(){
 const html=[page("/"),...langs.flatMap(lang=>{
  const dir="/"+(lang==="en"?"":lang+"/")+"tractors/";
  return [page(dir),page(dir+"alpha-model/"),page(dir+"beta-model/")];
 })];
 const forum=[page("/tr/forum/"),page("/tr/forum/approved-research/")];
 const image=[html[2],html[5],forum[1]];
 const childUrls=fileNames.map(f=>page("/"+f));
 const index='<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+childUrls.map(u=>'<sitemap><loc>'+u+'</loc></sitemap>').join("")+'</sitemapindex>';
 const children=Object.fromEntries([[childUrls[0],urlset(html)],[childUrls[1],urlset(forum)],[childUrls[2],urlset(image,true)]]);
 return {indexXml:index,children,html,forum,image,childUrls};
}
test("normal overlapping images and approved forum image pages never count as duplicate SEO pages",()=>{
 const f=fixture();const result=parseProductionSitemapInventory(f);
 assert.equal(result.indexChildren,3);assert.equal(result.htmlPages.size,31);
 assert.equal(result.forumPages.size,2);
 assert.equal(result.imagePages.size,3);
 assert.equal(result.pages.size,33);
 assert.equal(result.modelCount,20);
 assert.equal(result.modelsPerLocale,2);
 assert.equal(result.imagePagesAlreadyInHtml,2);
 assert.equal(result.imagePagesInForumOnly,1);
});
test("duplicate pages inside a child, missing child, unknown child and unlisted images fail closed",()=>{
 const f=fixture();
 f.children[f.childUrls[0]]=urlset([...f.html,f.html[0]]);
 assert.throws(()=>parseProductionSitemapInventory(f),/Duplicate html page/);
 const missing=fixture();
 delete missing.children[missing.childUrls[2]];
 assert.throws(()=>parseProductionSitemapInventory(missing),/Missing fetched child/);
 const unlisted=fixture();
 unlisted.children[unlisted.childUrls[2]]=urlset([page("/private/forum-photo/")],true);
 assert.throws(()=>parseProductionSitemapInventory(unlisted),/unapproved or unlisted/);
 const alien=fixture();
 alien.indexXml=alien.indexXml.replace("image-sitemap.xml","private-sitemap.xml");
 assert.throws(()=>parseProductionSitemapInventory(alien),/Unexpected sitemap child/);
});
test("hidden/unapproved, duplicated or offsite forum URLs must not enter the SEO crawl",()=>{
 const f=fixture();
 f.children[f.childUrls[1]]=urlset([page("/hidden-other/")]);
 assert.throws(()=>parseProductionSitemapInventory(f),/Non-forum URL/);
 const offsite=fixture();
 offsite.children[offsite.childUrls[1]]=urlset(["https://external.example/tr/forum/approved-research/"]);
 assert.throws(()=>parseProductionSitemapInventory(offsite),/Noncanonical\/offsite/);
 const overlap=fixture();
 overlap.children[overlap.childUrls[1]]=urlset([overlap.html[0]]);
 assert.throws(()=>parseProductionSitemapInventory(overlap),/Non-forum URL/);
});
test("partial locale coverage and swapped model slug are both rejected",()=>{
 const f=fixture();
 f.children[f.childUrls[0]]=urlset(f.html.filter(x=>x!==page("/de/tractors/beta-model/")));
 assert.throws(()=>parseProductionSitemapInventory(f),/Localized model slug parity failed: de/);
 const changed=fixture();
 changed.children[changed.childUrls[0]]=urlset(changed.html.map(x=>x===page("/ja/tractors/beta-model/")?page("/ja/tractors/not-beta-model/"):x));
 assert.throws(()=>parseProductionSitemapInventory(changed),/Localized model slug parity failed: ja/);
});
test("daily audit checks all editorial and forum pages, cycles model samples; weekly checks entire unique sitemap",()=>{
 const f=fixture(),inventory=parseProductionSitemapInventory(f);
 const first=selectProductionSeoPages(inventory,{mode:"daily",day:0,samplePerLocale:1});
 const second=selectProductionSeoPages(inventory,{mode:"daily",day:1,samplePerLocale:1});
 assert.equal(first.length,23); // one homepage, 10 catalog landings, two forum, ten model samples
 assert.equal(second.length,23);
 assert.ok(first.includes(page("/tr/forum/approved-research/")));
 assert.ok(second.includes(page("/tr/forum/approved-research/")));
 assert.ok(first.includes(page("/tr/tractors/")));
 assert.ok(first.includes(page("/tr/tractors/alpha-model/")));
 assert.ok(second.includes(page("/tr/tractors/beta-model/")));
 const full=selectProductionSeoPages(inventory,{mode:"full"});
 assert.equal(full.length,33);
 assert.equal(new Set(full).size,33);
});

test("reviewed Deutz GS EN/TR URLs must exist in fetched HTML sitemap (not images or forum)",()=>{
 assert.deepEqual(REVIEWED_PAIR_PATHS,[
  "/compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/",
  "/tr/compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/",
 ]);
 const f=fixture(), URLs=REVIEWED_PAIR_PATHS.map(page);
 const before=reviewedPairSitemapCoverage(parseProductionSitemapInventory(f));
 assert.equal(before.expected,2);
 assert.equal(before.listed,0);
 assert.deepEqual(before.missing,URLs);
 // An unrelated image child entry must NOT count as a canonical HTML page.
 const imageOnly=fixture();
 imageOnly.children[imageOnly.childUrls[2]]=urlset([page("/")],true);
 assert.deepEqual(reviewedPairSitemapCoverage(parseProductionSitemapInventory(imageOnly)).missing,URLs);
 // The HTML child contains both actual published URLs: no false alarm.
 f.children[f.childUrls[0]]=urlset([...f.html,...URLs]);
 const live=reviewedPairSitemapCoverage(parseProductionSitemapInventory(f));
 assert.equal(live.listed,2);
 assert.deepEqual(live.missing,[]);
 assert.equal(live.source,"fetched_master_index_and_html_children");
 // Even one missing language-specific article must remain a hard audit error.
 f.children[f.childUrls[0]]=urlset([...f.html,URLs[0]]);
 const oneMissing=reviewedPairSitemapCoverage(parseProductionSitemapInventory(f));
 assert.equal(oneMissing.listed,1);
 assert.deepEqual(oneMissing.missing,[URLs[1]]);
 // No unreviewed language path is in the exact published set.
 assert.ok(!REVIEWED_PAIR_PATHS.some(x=>/^\/(?:de|fr|zh|es|ja|ru|hi|pt-br)\//.test(x)));
 assert.throws(()=>reviewedPairSitemapCoverage(null),/Missing parsed HTML sitemap inventory/);
});


test("explicit full audit cannot silently degrade to a daily sample",()=>{
 assert.equal(resolveProductionSeoMode(undefined),"daily");
 assert.equal(resolveProductionSeoMode("daily"),"daily");
 assert.equal(resolveProductionSeoMode("full"),"full");
 for(const mode of ["","FULL","weekly",null])assert.throws(()=>resolveProductionSeoMode(mode),/Invalid SEO audit mode/);
});
test("full and daily coverage require actual exact page inspection, not just a green run",()=>{
 const inventory=parseProductionSitemapInventory(fixture());
 const full=selectProductionSeoPages(inventory,{mode:"full"});
 const daily=selectProductionSeoPages(inventory,{mode:"daily",day:0,samplePerLocale:1});
 assert.deepEqual(verifyProductionSeoCoverage(inventory,full,full,"full"),{plannedPages:33,checkedPages:33,totalIndexablePages:33,fullCoverage:true});
 assert.equal(verifyProductionSeoCoverage(inventory,daily,daily,"daily").fullCoverage,false);
 assert.throws(()=>verifyProductionSeoCoverage(inventory,daily,daily,"full"),/Full SEO plan/);
 assert.throws(()=>verifyProductionSeoCoverage(inventory,full,full.slice(1),"full"),/Incomplete/);
 assert.throws(()=>verifyProductionSeoCoverage(inventory,full,[...full.slice(1),full[1]],"full"),/duplicate/);
 assert.throws(()=>verifyProductionSeoCoverage(inventory,daily,[...daily.slice(1),page("/not-inspected/")],"daily"),/Incomplete/);
});


test("all twenty existing localized farm tools must be present in actual HTML sitemap inventory",()=>{
 const f=fixture();
 const expected=langs.flatMap(lang=>["/farm-advisor/","/guides/farm-cost-calculator/"].map(path=>(lang==="en"?"":"/"+lang)+path));
 assert.deepEqual(FARM_TOOL_PATHS,expected);
 assert.equal(new Set(FARM_TOOL_PATHS).size,20);
 const urls=expected.map(page);
 assert.deepEqual(farmToolSitemapCoverage(parseProductionSitemapInventory(f)).missing,urls);
 f.children[f.childUrls[0]]=urlset([...f.html,...urls]);
 const coverage=farmToolSitemapCoverage(parseProductionSitemapInventory(f));
 assert.equal(coverage.expected,20);assert.equal(coverage.listed,20);
 assert.deepEqual(coverage.missing,[]);
 const missing=page("/tr/guides/farm-cost-calculator/");
 f.children[f.childUrls[0]]=urlset([...f.html,...urls.filter(url=>url!==missing)]);
 const partial=farmToolSitemapCoverage(parseProductionSitemapInventory(f));
 assert.equal(partial.listed,19);assert.deepEqual(partial.missing,[missing]);
 assert.deepEqual(farmToolSitemapCoverage({htmlPages:new Set(),imagePages:new Set(urls),forumPages:new Set(urls)}).missing,urls);
 assert.throws(()=>farmToolSitemapCoverage(null),/Missing parsed HTML sitemap inventory/);
});


test("sitemap comments cannot masquerade as published pages or children, and truncated XML fails closed",()=>{
 const f=fixture();
 f.indexXml=f.indexXml.replace(/<sitemap><loc>[^<]*image-sitemap.xml<\/loc><\/sitemap>/,"<!-- $& -->");
 assert.throws(()=>parseProductionSitemapInventory(f),/Unexpected child sitemap count/);
 const hidden=fixture(),key=hidden.childUrls[0];
 hidden.children[key]=hidden.children[key].replace("<url><loc>"+page("/de/tractors/beta-model/")+"</loc></url>","<!-- $& -->");
 assert.throws(()=>parseProductionSitemapInventory(hidden),/Localized model slug parity failed: de/);
 const extra=fixture();
 extra.children[extra.childUrls[0]]=extra.children[extra.childUrls[0]].replace("</urlset>","<!-- <url><loc>https://tractorvs.com/not-published/</loc></url> --></urlset>");
 assert.equal(parseProductionSitemapInventory(extra).pages.has(page("/not-published/")),false);
 for(const bad of [
  x=>x.replace("</urlset>",""),
  x=>x.replace("</urlset>","<url><loc>"+page("/broken/")+"</loc></urlset>"),
  x=>"<!DOCTYPE urlset [<!ENTITY foo 'x'>]>"+x,
  x=>"<html>"+x+"</html>",
  x=>x.replace("</urlset>","<urlset></urlset></urlset>")
 ]){const f=fixture();f.children[f.childUrls[0]]=bad(f.children[f.childUrls[0]]);assert.throws(()=>parseProductionSitemapInventory(f));}
});


test("comments cannot splice a malformed tag or canonical URL into valid inventory",()=>{
 const f=fixture(),key=f.childUrls[0];
 f.children[key]=f.children[key].replace("<url><loc>","<ur<!-- hidden -->l><loc>");
 assert.throws(()=>parseProductionSitemapInventory(f));
 const g=fixture();g.children[key]=g.children[key].replace("https://tractorvs.com/","https://tract<!-- hidden -->orvs.com/");
 assert.throws(()=>parseProductionSitemapInventory(g));
 const h=fixture();h.children[key]=h.children[key].replace("</urlset>","<!-- malformed -- inside --></urlset>");
 assert.throws(()=>parseProductionSitemapInventory(h),/malformed comment/);
});

test("full audit evidence preserves successful, failed and uninspected URLs independently",()=>{
 const planned=[page("/"),page("/tr/"),page("/de/"),page("/ja/")];
 const results=new Map([[planned[0],{httpStatus:200,contentType:"text/html",inspected:true}],[planned[1],{httpStatus:404,contentType:"text/html",inspected:false}],[planned[2],{httpStatus:200,contentType:"text/html",inspected:true}]]);
 const rows=buildProductionSeoPageEvidence(planned,results,[{page:"/tr/",code:"page-http"},{page:planned[2],code:"canonical"}],[{page:"/",code:"title-length-guidance"}]);
 assert.equal(rows.length,4);
 assert.deepEqual(rows.map(r=>r.outcome),["inspected","error","error","incomplete"]);
 assert.deepEqual(rows.map(r=>r.httpStatus),[200,404,200,null]);
 assert.deepEqual(rows[0].warnings,["title-length-guidance"]);
 assert.deepEqual(rows[2].errors,["canonical"]);
 assert.equal(rows[2].inspected,true);
 assert.throws(()=>buildProductionSeoPageEvidence([...planned,planned[0]],results),/Invalid per-page/);
 assert.throws(()=>buildProductionSeoPageEvidence(planned,new Map([[page("/unknown/"),{}]])),/Invalid per-page/);
});

test("sitemap inventory rejects unsupported URL encodings, empty segments, and forum URLs in the HTML shard",()=>{
 for(const path of ["/tr/tractors/%2Fmodel/","/tr//tractors/","/tr/tractors/%61-model/","/tr/forum/hidden-topic/"]){
  const f=fixture();f.children[f.childUrls[0]]=urlset([...f.html,page(path)]);
  assert.throws(()=>parseProductionSitemapInventory(f),/Noncanonical\/offsite|Forum URL outside dedicated sitemap/);
 }
});
test("sitemap protocol size and entry limits fail closed before crawl",()=>{
 const f=fixture();
 f.children[f.childUrls[0]]="<urlset>"+" ".repeat(52_428_801)+"</urlset>";
 assert.throws(()=>parseProductionSitemapInventory(f),/50 MiB/);
 const g=fixture();g.children[g.childUrls[0]]=urlset(Array.from({length:50_001},(_,i)=>page("/entry-"+i+"/")));
 assert.throws(()=>parseProductionSitemapInventory(g),/50,000 entry/);
});

test("image sitemap must provide HTTPS image locations and deduplicated first-party asset paths",()=>{
 const f=fixture(),key=f.childUrls[2];
 assert.deepEqual([...parseProductionSitemapInventory(f).imageAssetPaths],["/assets/photo.jpg"]);
 for(const bad of [
  x=>x.replace(/<image:image>[\s\S]*?<\/image:image>/g,""),
  x=>x.replace("https://tractorvs.com/assets/photo.jpg","http://tractorvs.com/assets/photo.jpg"),
  x=>x.replace("<image:loc>","<image:loc>https://tractorvs.com/assets/other.jpg</image:loc><image:loc>")
 ]){const g=fixture();g.children[key]=bad(g.children[key]);assert.throws(()=>parseProductionSitemapInventory(g),/image/i);}
});

test("master sitemap is validated before any child request can be made",()=>{
 const f=fixture();
 assert.deepEqual(productionSitemapChildren(f.indexXml),f.childUrls);
 for(const path of ["/api/visitor-country","/sitemap-0.xml?x=1","/sitemap-0.xml#fragment","/private.xml","/sitemap-0.xml/"]){
  assert.throws(()=>productionSitemapChildren(f.indexXml.replace(BASE+"/sitemap-0.xml",BASE+path)),/sitemap child/);
 }
 assert.throws(()=>productionSitemapChildren(f.indexXml.replace(BASE+"/sitemap-0.xml","https://elsewhere.example/sitemap-0.xml")),/Offsite/);
 assert.throws(()=>productionSitemapChildren(f.indexXml.replace(BASE+"/sitemap-0.xml","https://user@tractorvs.com/sitemap-0.xml")),/Offsite/);
 const duplicate=f.indexXml.replace(BASE+"/sitemap-0.xml",BASE+"/forum-sitemap.xml");
 assert.throws(()=>productionSitemapChildren(duplicate),/Duplicate/);
});

test("canonical record dates exclude commented markup and preserve explicit lastmod values",()=>{
 const xml='<urlset><url><loc>'+page("/")+'</loc><!-- <lastmod>2030-01-01</lastmod> --><lastmod>2026-11-27</lastmod></url><url><loc>'+page("/tr/")+'</loc></url></urlset>';
 assert.deepEqual(canonicalSitemapRecords(xml),[{url:page("/"),lastmod:"2026-11-27"},{url:page("/tr/"),lastmod:null}]);
 assert.throws(()=>canonicalSitemapRecords(xml.replace("</lastmod></url>","</lastmod><lastmod/></url>")),/lastmod/);
});

test("capacity telemetry preserves hard limits and warns before ledger exhaustion",()=>{
 const f=fixture(),inventory=parseProductionSitemapInventory(f);
 const report=sitemapCapacityReport({...f,inventory});
 assert.equal(report.documents.length,4);
 assert.equal(report.ledger.used,31);
 assert.equal(report.ledger.limit,20_000);
 assert.equal(report.ledger.remaining,19_969);
 assert.deepEqual(report.warnings,[]);
 const large={htmlPages:new Set(Array.from({length:16_000},(_,i)=>page("/synthetic-"+i+"/")))};
 const near=sitemapCapacityReport({...f,inventory:large});
 assert.equal(near.warnings.some(w=>w.kind==="ledger-html-pages"),true);
 assert.equal(SITEMAP_LIMITS.children,30);
 assert.equal(SITEMAP_LIMITS.entries,50_000);
});

test("live lastmod validates calendar dates and explicit timestamps without inventing missing dates",()=>{
 const now=Date.parse("2026-11-30T15:00:00Z");
 for(const value of ["2024-02-29","2026-11-29","2026-11-30T14:59:59.123Z","2026-11-30T17:00:00+03:00"])assert.equal(validSitemapLastmod(value,now),true,value);
 for(const value of ["2026-02-29","2026-11-31","2026-11-30T12:00","2026-12-01","2026-11-30T15:00:01Z","11/29/2026","2026-11-30T24:00:00Z"])assert.equal(validSitemapLastmod(value,now),false,value);
 const f=fixture();f.children[f.childUrls[0]]=f.children[f.childUrls[0]].replace("</loc>","</loc><lastmod>2026-11-31</lastmod>");
 const report=inspectSitemapDates({...f,now});
 assert.equal(report.errors.length,1);
 assert.equal(report.documents.find(x=>x.url===f.childUrls[0]).dated,1);
 assert.equal(report.documents.find(x=>x.url===f.childUrls[0]).undated,30);
});
