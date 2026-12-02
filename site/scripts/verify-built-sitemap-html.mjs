/** Full static sitemap release gate: only genuine indexable canonical HTML
 * is submitted. Do not inspect or remove legitimate excluded URLs.
 * Shares the live sitemap inventory and discovery graph implementations. */
import {readFileSync,readdirSync,existsSync} from "node:fs";
import {join} from "node:path";
import {readIndexingHead} from "./indexing-head.mjs";
import {inspectPublicRobotsCoverage} from "./canonical-robots-coverage.mjs";
import {parseProductionSitemapInventory} from "./production-sitemap-inventory.mjs";
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr,googleIndexingBlockedByMeta,publicSearchMetaRestrictions} from "./seo-html-attributes.mjs";
import {inspectLocaleAnnotations,PUBLIC_LOCALE_TAGS} from "./verify-published-site-inventory.mjs";
import {extractCanonicalAnchors,summarizeCanonicalGraph} from "./production-internal-link-graph.mjs";
import {inspectModelSearchGraph,modelIdentityRegistry} from "./model-search-graph.mjs";
import {inspectEditorialSearchGraph} from "./editorial-search-graph.mjs";
import {inspectReviewedImpulsBuiltPage,inspectReviewedImpulsInventory} from "./reviewed-impuls-built-evidence.mjs";
const ORIGIN="https://tractorvs.com";
const fail=msg=>{throw Error("[TractorVS SITEMAP HTML BLOCKED] "+msg)};
export function inspectSitemapHtml(html,url,pages,parsed){
 const errors=[],scan=parsed??scanHeadTags(html,{document:true});
 if(scan.headCount===0)return ["missing-head"];
 if(scan.headCount!==1)errors.push("duplicate-head");
 const a=inspectLocaleAnnotations(scan.headLinks);
 if(a.errors.length)errors.push(...a.errors);
 if(a.canonical.length!==1||a.canonical[0]!==url)errors.push("wrong-or-duplicate-canonical");
 if(googleIndexingBlockedByMeta(scan.metas))errors.push("index-blocked");
 for(const issue of publicSearchMetaRestrictions(scan.metas))errors.push("public-search-"+issue);
 if(scan.metas.some(tag=>(attr(tag,"http-equiv")||"").trim().toLowerCase()==="refresh"))
  errors.push("meta-refresh");
 const pathname=new URL(url).pathname;
 const match=pathname.match(/^\/(tr|zh|hi|pt-br|fr|de|ru|ja|es)(?=\/)/);
 const lang=match?.[1]||"en";
 const base=match?pathname.slice(match[0].length):pathname;
 if(scan.htmlTags.length!==1||attr(scan.htmlTags[0],"lang")!==PUBLIC_LOCALE_TAGS[lang])errors.push("wrong-html-language");
 for(const [locale,code] of Object.entries(PUBLIC_LOCALE_TAGS)){
  const expected=ORIGIN+(locale==="en"?"":"/"+locale)+base;
  const actual=a.alternates.get(code.toLowerCase());
  if(pages.has(expected)?actual!==expected:actual!==undefined)errors.push("hreflang-"+code);
 }
 const english=ORIGIN+base;
 if(pages.has(english)?a.alternates.get("x-default")!==english:a.alternates.has("x-default"))
  errors.push("wrong-x-default");
 return errors;
}
// Reverse inventory: no silently omitted public directory-format routes.
// Verification HTML files and 404.html are not generated directory routes.
export function inspectUnlistedBuiltPage(html,url,pages){
 if(pages.has(url))return [];
 const h=readIndexingHead(html);
 if(h.noindex)return [];
 if(!h.hasHead||h.canonical.length!==1||!h.canonical[0])return ["unlisted-missing-canonical"];
 if(h.canonical[0]===url)return ["unlisted-indexable-canonical"];
 if(!pages.has(h.canonical[0]))return ["unlisted-invalid-canonical-target"];
 if(h.refresh)return ["unlisted-meta-refresh-review"];
 return [];
}
function verifyReverseInventory(dist,pages){
 let excluded=0;
 function visit(dir,segments=[]){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const file=join(dir,entry.name);
   if(entry.isDirectory())visit(file,[...segments,entry.name]);
   else if(entry.isFile()&&entry.name==="index.html"){
    if(segments.some(s=>! /^[A-Za-z0-9._~-]+$/.test(s)||s==="."||s===".."))
     fail("unsupported generated route");
    const url=ORIGIN+"/"+(segments.length?segments.join("/")+"/":"");
    if(pages.has(url))continue;
    const errors=inspectUnlistedBuiltPage(readFileSync(file,"utf8"),url,pages);
    if(errors.length)fail(url+" "+errors.join(", "));
    excluded++;
   }
  }
 }
 visit(dist);
 return excluded;
}
/** Optional AI navigation guide must point only to the actual canonical inventory
 * or sitemap documents. No claims of AI visibility or rank are inferred. */
export function inspectCrawlerGuideLinks(guide,inventory,childUrls){
 const allowed=new Set([...inventory.pages,...childUrls,ORIGIN+"/sitemap-index.xml"]);
 const errors=[];
 const links=[...guide.matchAll(/https:\/\/[^\s<>()\]]+/g)].map(m=>m[0].replace(/[.,;]+$/,""));
 for(const url of new Set(links)){
  let parsed;try{parsed=new URL(url);}catch{errors.push("invalid-guide-url");continue;}
  if(parsed.origin!==ORIGIN||parsed.search||parsed.hash||!allowed.has(url))errors.push("unlisted-guide-url: "+url);
 }
 return errors;
}
/** Check real direct navigation for existing high-value guide and research entrypoints.
 * Do not require unsupported translated guide editions or index excluded forums. */
export function inspectPriorityDiscovery(pages,observed){
 const errors=[];
 for(const locale of Object.keys(PUBLIC_LOCALE_TAGS)){
  const root=ORIGIN+(locale==="en"?"/":"/"+locale+"/");
  const paths=["tractors/","brands/","compare/","articles/","farm-advisor/","guides/farm-cost-calculator/","guides/choosing-a-tractor/","reviews/basak-2075-bk/"];
  if(locale==="en"||locale==="tr")paths.push("guides/tractor-technical-terms/","guides/pto-and-power-take-off/");
  const direct=new Set(observed.get(root)?.targets??[]);
  for(const path of paths){
   const target=root+path;
   if(!pages.has(target))errors.push("priority-page-missing: "+target);
   else if(!direct.has(target))errors.push("priority-home-link-missing: "+root+" -> "+target);
  }
 }
 return errors;
}
export function verifyBuiltSitemapHtml(dist){
 const indexXml=readFileSync(join(dist,"sitemap-index.xml"),"utf8");
 const children=new Map(readdirSync(dist).filter(n=>/^(?:sitemap-\d+|forum-sitemap|image-sitemap)\.xml$/.test(n))
  .map(n=>[ORIGIN+"/"+n,readFileSync(join(dist,n),"utf8")]));
 const inventory=parseProductionSitemapInventory({indexXml,children});
 const familyInventoryErrors=inspectReviewedImpulsInventory(inventory.pages);
 if(familyInventoryErrors.length)fail(familyInventoryErrors.join(", "));
 const guidePath=join(dist,"llms.txt");
 if(existsSync(guidePath)){
  const guideErrors=inspectCrawlerGuideLinks(readFileSync(guidePath,"utf8"),inventory,children.keys());
  if(guideErrors.length)fail(guideErrors.slice(0,10).join(", "));
 }
 const robotsErrors=inspectPublicRobotsCoverage(readFileSync(join(dist,"robots.txt"),"utf8"),[...inventory.pages].map(url=>new URL(url).pathname),[...children.keys()],inventory.imageAssetPaths);
 if(robotsErrors.length)fail("Public robots coverage: "+robotsErrors.slice(0,10).join(", "));
 const excluded=verifyReverseInventory(dist,inventory.pages);
 const observed=new Map(),identities=modelIdentityRegistry();
 for(const url of inventory.pages){
  const path=new URL(url).pathname;
  // All generated HTML routes use trailing slash and URL-safe slugs.
  // Refuse encoded separators and traversal before mapping to a local file.
  if(!/^\/(?:[a-zA-Z0-9._~-]+\/)*$/.test(path)||path.split("/").some(x=>x==="."||x===".."))
   fail("unsupported sitemap path: "+url);
  let html;
  try{html=readFileSync(join(dist,path.slice(1),"index.html"),"utf8")}
  catch{fail("sitemap destination has no generated HTML: "+url)}
  // Reuse one structural scan for canonical, robots and graph checks.
  const parsed=scanHeadTags(html,{document:true});
  const errors=[...inspectSitemapHtml(html,url,inventory.pages,parsed),...inspectReviewedImpulsBuiltPage(html,url)];
  if(errors.length)fail(url+" "+errors.join(", "));
  const editorialErrors=inspectEditorialSearchGraph(html,url,inventory.pages,parsed);
  if(editorialErrors.length)fail(url+" "+editorialErrors.join(", "));
  const model=/^\/(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/[a-z0-9-]+\/$/.exec(path);
  if(model){
   const graph=inspectModelSearchGraph(html,url,PUBLIC_LOCALE_TAGS[model[1]||"en"],parsed);
   const issues=[...graph.errors,...identities.observe(graph)];
   if(issues.length)fail(url+" "+issues.join(", "));
  }
  observed.set(url,extractCanonicalAnchors(html,url,inventory.pages));
 }
 const priorityErrors=inspectPriorityDiscovery(inventory.pages,observed);
 if(priorityErrors.length)fail(priorityErrors.slice(0,10).join(", "));
 const roots=Object.keys(PUBLIC_LOCALE_TAGS).map(l=>ORIGIN+(l==="en"?"/":"/"+l+"/"));
 const graph=summarizeCanonicalGraph(inventory.pages,observed,{fullCoverage:true,roots});
 if(!graph.complete||graph.noIncomingCount!==0||graph.unreachableCount!==0)
  fail("canonical discovery graph incomplete or disconnected: "+JSON.stringify({complete:graph.complete,noIncoming:graph.noIncoming?.slice(0,10),unreachable:graph.unreachable?.slice(0,10)}));
 return {pages:inventory.pages.size,modelPages:inventory.modelCount,edges:graph.verifiedEdges,reachable:graph.reachableObserved,excludedDirectoryPages:excluded};
}
