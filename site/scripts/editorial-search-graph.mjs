/** Production canonical HTML contract. Preview HTML deliberately emits no JSON-LD. */
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute} from "./seo-html-attributes.mjs";
import {extractCanonicalAnchors} from "./production-internal-link-graph.mjs";
const ORIGIN="https://tractorvs.com";
const localeRoute=/^\/(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?(.*)$/;
const guides=["guides/choosing-a-tractor/","guides/tractor-technical-terms/","guides/tractor-engine-power-and-torque/","guides/tractor-hydraulic-lift-explained/","guides/pto-and-power-take-off/","reviews/basak-2075-bk/"];
const pilot="compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/";
const safeStop="https://www.hse.gov.uk/agriculture/topics/machinery/safe-use-1.htm";
const fluid="https://www.hse.gov.uk/agriculture/topics/machinery/fluid.htm";
export function inspectEditorialSearchGraph(html,url,pages,parsed){
 const u=new URL(url),m=localeRoute.exec(u.pathname);
 if(u.origin!==ORIGIN||!m||u.search||u.hash)return ["editorial-route"];
 const locale=m[1]||"en",path=m[2],root=ORIGIN+(locale==="en"?"/":"/"+locale+"/"),hub=root+"articles/";
 const bilingual=locale==="en"||locale==="tr";
 const nativeGuide=path===guides[0]||path===guides[5]||(bilingual&&guides.includes(path));
 if(path!==""&&path!=="articles/"&&!nativeGuide)return [];
 const errors=[],nodes=[];
 const scan=parsed??scanHeadTags(html,{document:true});
 // Restrict editorial evidence to actual main-element anchor tags, excluding
 // comments, raw text and templates through the existing structural scanner.
 const mainTargets=new Set();
 for(const tag of scan.mainAnchors){
  const href=readOpeningTagAttribute(tag,"href");
  if(!href||href.startsWith("#"))continue;
  try{const target=new URL(href,url);if(target.protocol==="https:"&&!target.username&&!target.password&&!target.search&&!target.hash)mainTargets.add(target.href);}catch{}
 }
 const discovery=extractCanonicalAnchors(html,url,pages);
 if(discovery.unsupportedBase)errors.push("editorial-unsupported-base");
 for(const raw of scan.headJsonLd){
  try{const d=JSON.parse(raw);if(!d||typeof d!=="object"||d["@context"]!=="https://schema.org")throw Error();
   const entries=d["@graph"]??[d];if(!Array.isArray(entries)||entries.some(n=>!n||typeof n!=="object"||Array.isArray(n)))throw Error();nodes.push(...entries);
  }catch{errors.push("editorial-jsonld-parse");}
 }
 const one=type=>{const matches=nodes.filter(n=>n["@type"]===type);if(matches.length!==1)errors.push("editorial-"+type+"-count");return matches[0];};
 if(!path){
  const site=one("WebSite");
  if(site&&(site.name!=="TractorVS"||site.url!==ORIGIN+"/"))errors.push("editorial-website-identity");
  return errors;
 }
 if(path==="articles/"){
  const collection=one("CollectionPage"),list=one("ItemList");
  if(collection&&collection.url!==url)errors.push("editorial-collection-url");
  const expected=guides.map(p=>(bilingual||p===guides[0]||p===guides[5]?root:ORIGIN+"/")+p);
  if(bilingual)expected.push(root+pilot);
  if(list){const items=list.itemListElement;
   if(list.numberOfItems!==expected.length||!Array.isArray(items)||items.length!==expected.length||
     new Set(items.map(i=>i?.url)).size!==expected.length||items.some(i=>!expected.includes(i?.url)||!pages.has(i?.url)))errors.push("editorial-itemlist-identity");
   if(expected.some(target=>!mainTargets.has(target)||!discovery.targets.includes(target)))errors.push("editorial-itemlist-not-in-main");
  }
  return errors;
 }
 const crumb=one("BreadcrumbList");
 if(crumb&&(!Array.isArray(crumb.itemListElement)||!crumb.itemListElement.some(n=>n?.item===hub)||!mainTargets.has(hub)))errors.push("editorial-guide-breadcrumb");
 if(path===guides[4]||path===guides[3]){
  const article=one("TechArticle"),pto=path===guides[4];
  if(article&&(!Array.isArray(article.citation)||!article.citation.includes(pto?safeStop:fluid)||article.citation.includes(pto?fluid:safeStop)||article.dateModified!==(pto?"2026-12-01":"2026-11-22")))errors.push("editorial-safety-citation-date");
  if(article&&Array.isArray(article.citation)&&article.citation.some(citation=>typeof citation!=="string"||!mainTargets.has(citation)))errors.push("editorial-citation-not-in-main");
 }
 return errors;
}
