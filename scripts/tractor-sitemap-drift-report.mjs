/** Read-only diagnostic. Never writes lastmod, authorizes a release, or
 * normalizes new markup out of the official significance digest. */
import {readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {scanHeadTags} from "../site/scripts/verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr} from "../site/scripts/seo-html-attributes.mjs";
import {extractPublishedUrls,significantContentDigest,DIGEST_ALGORITHM,HISTORY_FILE,ROOT,ORIGIN,MAX_LEDGER_HTML_PAGES} from "./tractor-sitemap-history.mjs";
const locales=new Set(["tr","zh","hi","pt-br","fr","de","ru","ja","es"]);
const fail=message=>{throw Error("[TractorVS sitemap drift report] "+message)};
function canonicalPath(url){
 const u=new URL(url);
 if(u.origin!==ORIGIN||u.href!==url||u.username||u.password||u.search||u.hash||
    !/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(u.pathname)||u.pathname.split("/").some(x=>x==="."||x===".."))
   fail("Invalid canonical ledger URL");
 return u.pathname;
}
function routeGroup(url){
 const parts=canonicalPath(url).split("/").filter(Boolean),lang=locales.has(parts[0])?parts.shift():"en";
 const kind=parts.length===0?"home":parts[0]==="tractors"&&parts.length===2?"model":parts[0];
 return {lang,kind};
}
const read=(dist,url)=>readFileSync(join(dist,canonicalPath(url).slice(1),"index.html"),"utf8");
const norm=s=>s?.replace(/\s+/g," ").trim()??"";
// Evidence signals only, not browser visibility or significance decisions.
// Text inside a hidden element can still appear here; links and JSON-LD are
// compared as static source values, with no claim that Google indexed them.
export function compareSitemapDriftSections(oldHtml,newHtml){
 const before=scanHeadTags(oldHtml,{document:true,includeMainText:true}),after=scanHeadTags(newHtml,{document:true,includeMainText:true});
 const section=(html,tag)=>norm(html.match(new RegExp("<"+tag+"\\b[^>]*>([\\s\\S]*?)<\\/"+tag+">","i"))?.[1]);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const description=scan=>scan.headMetas.filter(tag=>(attr(tag,"name")||"").trim().toLowerCase()==="description").map(tag=>norm(attr(tag,"content")));
 const mainText=scan=>norm(scan.mainTextChunks.join(" "));
 const destinations=scan=>scan.mainAnchors.map(tag=>attr(tag,"href")).filter(h=>h!==null);
 return {
  titleChanged:!same(before.titles.map(norm),after.titles.map(norm)),
  descriptionChanged:!same(description(before),description(after)),
  mainMarkupChanged:section(oldHtml,"main")!==section(newHtml,"main"),
  mainSourceTextChanged:mainText(before)!==mainText(after),
  mainAnchorSequenceChanged:!same(destinations(before),destinations(after)),
  headJsonLdChanged:!same(before.headJsonLd,after.headJsonLd)
 };
}
export function inspectSitemapDrift({dist=join(ROOT,"site/dist"),historyPath=HISTORY_FILE,baselineDist=null}={}){
 const previous=JSON.parse(readFileSync(historyPath,"utf8"));
 if(previous?.version!==1||previous.digestAlgorithm!==DIGEST_ALGORITHM||!previous.pages||
    typeof previous.pages!=="object"||Array.isArray(previous.pages))fail("Exact current digest checkpoint required");
 const oldUrls=Object.keys(previous.pages).sort();
 if(!oldUrls.length||oldUrls.length>MAX_LEDGER_HTML_PAGES)fail("Invalid baseline inventory size");
 const urls=extractPublishedUrls(dist),oldSet=new Set(oldUrls),newSet=new Set(urls);
 for(const url of oldUrls){
  canonicalPath(url);
  if(!/^[0-9a-f]{64}$/.test(previous.pages[url]?.digest??""))fail("Invalid checkpoint digest");
 }
 // A historical directory is optional. When supplied it must reconstruct
 // every persisted digest, not merely match the old page count or Git SHA.
 if(baselineDist){
  const baselineUrls=extractPublishedUrls(baselineDist);
  if(baselineUrls.length!==oldUrls.length||baselineUrls.some(url=>!oldSet.has(url)))fail("Baseline inventory mismatch");
  for(const url of baselineUrls)
   if(significantContentDigest(read(baselineDist,url),url)!==previous.pages[url].digest)
    fail("Baseline cannot reproduce checkpoint: "+url);
 }
 const groups=new Map();
 function record(url,state,signals=null){
  const {lang,kind}=routeGroup(url),key=lang+"/"+kind;
  if(!groups.has(key))groups.set(key,{lang,kind,unchanged:0,changed:0,added:0,removed:0,sectionCompared:0,titleChanged:baselineDist?0:null,descriptionChanged:baselineDist?0:null,mainMarkupChanged:baselineDist?0:null,mainSourceTextChanged:baselineDist?0:null,mainAnchorSequenceChanged:baselineDist?0:null,headJsonLdChanged:baselineDist?0:null,samples:[]});
  const group=groups.get(key);group[state]++;
  if(signals){group.sectionCompared++;for(const [k,v] of Object.entries(signals))if(v)group[k]++;}
  if(state!=="unchanged"&&group.samples.length<3)group.samples.push({url,state,...(signals||{})});
 }
 const summary={oldPages:oldUrls.length,newPages:urls.length,unchanged:0,changed:0,added:0,removed:0};
 for(const url of urls){
  const html=read(dist,url),digest=significantContentDigest(html,url);
  const state=!oldSet.has(url)?"added":previous.pages[url].digest===digest?"unchanged":"changed";
  summary[state]++;
  const signals=state==="changed"&&baselineDist?compareSitemapDriftSections(read(baselineDist,url),html):null;
  record(url,state,signals);
 }
 for(const url of oldUrls)if(!newSet.has(url)){summary.removed++;record(url,"removed")}
 return {schema:2,readOnly:true,publicationApproved:false,baselineVerified:Boolean(baselineDist),digestAlgorithm:DIGEST_ALGORITHM,
  summary,groups:[...groups.values()].sort((a,b)=>(a.lang+"/"+a.kind).localeCompare(b.lang+"/"+b.kind))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.argv.length<4||process.argv.length>5)fail("Usage: node scripts/tractor-sitemap-drift-report.mjs <candidate-dist> <history.json> [verified-baseline-dist]");
  console.log(JSON.stringify(inspectSitemapDrift({dist:process.argv[2],historyPath:process.argv[3],baselineDist:process.argv[4]??null}),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
