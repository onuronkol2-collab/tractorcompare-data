/** Verify all actual localized brand collections. Required established pilots may never disappear.
 * New candidates remain source/count gated in the public catalogue. No network or production writes.
 */
import {readFileSync,readdirSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {BRAND_DISCOVERY_PILOTS} from "../src/lib/brand-discovery-pilot.mjs";
import {readOpeningTagAttribute as attr,googleIndexingBlockedByMeta} from "./seo-html-attributes.mjs";
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
export const BASE="https://tractorvs.com";
export const SLUGS=["mccormick","valtra","tafe","sonalika","swaraj"];
export const PREFIXES=["","tr/","zh/","hi/","pt-br/","fr/","de/","ru/","ja/","es/"];
const TAGS=["en","tr","zh-Hans","hi","pt-BR","fr","de","ru","ja","es"];
export function auditPilotHtml(html,{slug,prefix}){
 const path="/"+prefix+"brands/"+slug+"/";
 const origin=BASE+path;
 const articles=[...html.matchAll(/<article\b[^>]*class="brand-model"[^>]*>[\s\S]*?<\/article>/g)].map(x=>x[0]);
 const hrefs=articles.map(article=>(article.match(/<h3\b[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"/)||[])[1]||"");
 const unique=new Set(hrefs);
 const expectedDetailPrefix="/"+prefix+"tractors/";
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1]||"";
 const {links,metas}=scanHeadTags(head);
 const canonicalLinks=links.filter(tag=>attr(tag,"rel")==="canonical").map(tag=>attr(tag,"href"));
 const canonical=canonicalLinks.length===1?canonicalLinks[0]:null;
 const indexable=metas.some(tag=>attr(tag,"name")==="robots"&&attr(tag,"content")==="index,follow,max-image-preview:large")&&!googleIndexingBlockedByMeta(metas);
 const alternatives=links.filter(tag=>attr(tag,"rel")==="alternate"&&attr(tag,"hreflang")!==null).map(tag=>[attr(tag,"hreflang"),attr(tag,"href")]);
 const expected=new Map(TAGS.map((tag,i)=>[tag,BASE+"/"+PREFIXES[i]+"brands/"+slug+"/"]));
 expected.set("x-default",BASE+"/brands/"+slug+"/");
 const alternatesOk=alternatives.length===expected.size&&new Set(alternatives.map(x=>x[0])).size===expected.size&&alternatives.every(([tag,href])=>expected.get(tag)===href);
 const externalSources=articles.filter(article=>/<a\b[^>]*href="https?:\/\/[^"]+"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/.test(article)).length;
 const validLinks=hrefs.every(href=>href.startsWith(expectedDetailPrefix)&&/^[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(href.slice(expectedDetailPrefix.length)));
 const sourceMinimum=BRAND_DISCOVERY_PILOTS.find(p=>p.slug===slug)?.minimumSourceRecords||1;
 const htmlTag=html.match(/<html\b[^>]*>/i)?.[0]||"";
 const languageOk=attr(htmlTag,"lang")===TAGS[PREFIXES.indexOf(prefix)];
 const passed=articles.length>=10&&unique.size===articles.length&&validLinks&&canonical===origin&&indexable&&alternatesOk&&languageOk&&externalSources>=sourceMinimum;
 return {path,models:articles.length,modelLinks:hrefs.filter(Boolean).length,modelSlugs:validLinks?hrefs.map(href=>href.slice(expectedDetailPrefix.length,-1)).sort():[],unique:unique.size,externalSources,canonical,indexable,alternatesOk,languageOk,passed};
}
export function verifyPilotArtifacts(dist){
 const reports=[];
 const modelSets=new Map();
 const allowed=new Set(BRAND_DISCOVERY_PILOTS.map(p=>p.slug));
 const byLocale=PREFIXES.map(prefix=>new Set(readdirSync(join(dist,prefix,"brands"),{withFileTypes:true}).filter(d=>d.isDirectory()&&existsSync(join(dist,prefix,"brands",d.name,"index.html"))).map(d=>d.name)));
 const published=byLocale[0];
 for(const slug of SLUGS)if(!published.has(slug))throw Error("Missing established published brand: "+slug);
 for(const slug of published)if(!allowed.has(slug))throw Error("Unexpected brand collection: "+slug);
 const sitemaps=readdirSync(dist).filter(x=>/^sitemap-\d+\.xml$/.test(x)).map(name=>readFileSync(join(dist,name),"utf8")).join("\n");
 const sitemapLocs=new Set([...sitemaps.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]));
 for(const [i,prefix] of PREFIXES.entries()){
  if(byLocale[i].size!==published.size||[...published].some(slug=>!byLocale[i].has(slug)))throw Error("Brand collection locale parity failure: "+prefix);
  const catalog=readFileSync(join(dist,prefix,"tractors","index.html"),"utf8");
  const directory=readFileSync(join(dist,prefix,"brands","index.html"),"utf8");
  for(const slug of published){
   const html=readFileSync(join(dist,prefix,"brands",slug,"index.html"),"utf8");
   const result=auditPilotHtml(html,{slug,prefix});
   if(!result.passed)throw Error("Invalid brand discovery page: "+JSON.stringify(result));
   const identity=result.modelSlugs.join("\n");
   if(i===0)modelSets.set(slug,identity);
   else if(modelSets.get(slug)!==identity)throw Error("Localized model identity mismatch: "+result.path);
   for(const model of result.modelSlugs){
    const detail="/"+prefix+"tractors/"+model+"/";
    if(!existsSync(join(dist,prefix,"tractors",model,"index.html"))||!sitemapLocs.has(BASE+detail))throw Error("Missing published model target: "+detail);
   }
   const target="/"+prefix+"brands/"+slug+"/";
   if(!sitemapLocs.has(BASE+target))throw Error("Brand page missing from sitemap: "+target);
   if(!catalog.includes('href="'+target+'"')||!directory.includes('href="'+target+'"'))throw Error("Missing SSR brand navigation: "+target);
   reports.push(result);
  }
 }
 return {pages:reports.length,modelsByPage:reports.map(r=>({path:r.path,count:r.models}))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dist=resolve(fileURLToPath(new URL("../dist",import.meta.url)));
 console.log("TRACTORVS_BRAND_PILOT_QA "+JSON.stringify(verifyPilotArtifacts(dist)));
}
