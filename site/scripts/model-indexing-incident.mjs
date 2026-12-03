// Targeted read-only incident investigation. Not Googlebot, Google index status,
// a release gate, an indexing submission, or a crawler-access guarantee.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {PRODUCTION_ORIGIN as ORIGIN,inspectPublicPage} from "./live-public-response.mjs";
import {releaseFromHtml} from "./live-release-readiness.mjs";
import {productionSitemapChildren,canonicalSitemapRecords,SITEMAP_LIMITS} from "./production-sitemap-inventory.mjs";
import {blockedCanonicalPaths} from "./canonical-robots-coverage.mjs";
import {extractCanonicalAnchors} from "./production-internal-link-graph.mjs";
import {verifyModelDiscoveryMarkup} from "./verify-published-site-inventory.mjs";
import {verifiedReleaseSha} from "../src/lib/release-provenance.mjs";

export const MAX_INCIDENT_URLS=30;
const MODEL=/^\/(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/([a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8})\/$/;
export function modelIncidentTargets(values){
 if(!Array.isArray(values)||!values.length||values.length>MAX_INCIDENT_URLS||new Set(values).size!==values.length)
  throw Error("Expected 1–30 unique exact model URLs");
 return values.map(value=>{
  if(typeof value!=="string"||value.length>500)throw Error("Invalid model URL");
  let u;try{u=new URL(value)}catch{throw Error("Invalid model URL");}
  const m=MODEL.exec(u.pathname);
  if(u.origin!==ORIGIN||u.username||u.password||u.search||u.hash||u.href!==value||!m)
   throw Error("Only canonical public TractorVS model URLs are allowed");
  return {url:value,path:u.pathname,locale:m[1]||"en",slug:m[2],catalogPath:"/"+(m[1]?m[1]+"/":"")+"tractors/"};
 });
}
async function cappedText(response,limit){
 if(Number(response.headers.get("content-length"))>limit)throw Error("Response exceeds incident audit size limit");
 if(!response.body)return "";
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let bytes=0,result="";
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>limit){await reader.cancel();throw Error("Response exceeds incident audit size limit");}
   result+=decoder.decode(value,{stream:true});
  }
  return result+decoder.decode();
 }finally{reader.releaseLock();}
}
export async function probeModelIndexingIncident(values,{expectedRelease,fetchFn=fetch}={}){
 const targets=modelIncidentTargets(values);
 const release=verifiedReleaseSha(expectedRelease);
 if(!release||release!==expectedRelease)throw Error("Exact lowercase production SHA required");
 const xmlMime=/^(?:application|text)\/xml(?:;|$)/i,htmlMime=/^text\/html(?:;|$)/i;
 const request=async(url,limit=4_000_000)=>{
  if(new URL(url).origin!==ORIGIN)throw Error("Off-origin incident request refused");
  const response=await fetchFn(url,{redirect:"manual",signal:AbortSignal.timeout(15000),headers:{"User-Agent":"TractorVS-indexing-incident-audit/1.0","Cache-Control":"no-cache"}});
  if(response.status===429||response.headers.get("retry-after")||response.headers.get("cf-mitigated")==="challenge")
   {await response.body?.cancel();throw Error("Public endpoint rate-limited or challenged; stop and investigate access");}
  const body=await cappedText(response,limit);
  return {status:response.status,contentType:response.headers.get("content-type")||"",headerRobots:response.headers.get("x-robots-tag"),body};
 };
 const required=async(url,mime,limit)=>{
  const r=await request(url,limit);
  if(r.status!==200||!mime.test(r.contentType))throw Error("Cannot establish incident evidence for "+new URL(url).pathname+" (HTTP "+r.status+")");
  return r.body;
 };
 const root=async()=>{
  const html=await required(ORIGIN+"/",htmlMime,4_000_000);
  if(releaseFromHtml(html)!==release)throw Error("Production release marker changed or does not match requested SHA");
 };
 await root();
 const robotsUrl=ORIGIN+"/robots.txt",indexUrl=ORIGIN+"/sitemap-index.xml";
 const robots=await required(robotsUrl,/^text\/plain(?:;|$)/i,256_000);
 const index=await required(indexUrl,xmlMime,1_000_000);
 const children=productionSitemapChildren(index).filter(u=>/^\/sitemap-[0-9]+\.xml$/.test(new URL(u).pathname));
 const documents=new Map(),inventory=new Set();
 for(const url of children){
  const xml=await required(url,xmlMime,SITEMAP_LIMITS.xmlBytes);
  documents.set(url,xml);
  for(const {url:page} of canonicalSitemapRecords(xml)){
   if(inventory.has(page))throw Error("Duplicate HTML sitemap URL");
   inventory.add(page);
   if(inventory.size>SITEMAP_LIMITS.ledgerHtmlPages)throw Error("HTML inventory exceeds audit limit");
  }
 }
 const blocked=new Set(blockedCanonicalPaths(robots,targets.map(t=>t.path)));
 const candidateUrls=new Set(targets.map(t=>t.url));
 const catalogues=new Map();
 for(const path of new Set(targets.map(t=>t.catalogPath))){
  const url=ORIGIN+path,r=await request(url);
  const errors=inspectPublicPage({path,finalPath:path,...r});
  if(r.status===200&&htmlMime.test(r.contentType)&&releaseFromHtml(r.body)!==release)throw Error("Mixed catalogue release marker: "+path);
  const anchors=errors.length?null:extractCanonicalAnchors(r.body,url,candidateUrls);
  catalogues.set(path,{errors,anchors});
 }
 const rows=[];
 for(const t of targets){
  const r=await request(t.url);
  const listed=inventory.has(t.url),catalogue=catalogues.get(t.catalogPath);
  const errors=inspectPublicPage({path:t.path,finalPath:t.path,...r});
  const marker=r.status===200&&htmlMime.test(r.contentType)?releaseFromHtml(r.body):null;
  // Do not silently accept a different deployed page as a result for this release.
  if(r.status===200&&htmlMime.test(r.contentType)&&marker!==null&&marker!==release)
   throw Error("Mixed model release marker: "+t.path);
  const linkObserved=catalogue.anchors&&!catalogue.anchors.unsupportedBase?catalogue.anchors.targets.includes(t.url):null;
  let markupError=null;
  if(r.status===200&&htmlMime.test(r.contentType)&&marker===release&&linkObserved!==null){
   try{verifyModelDiscoveryMarkup({html:r.body,slug:t.slug,locale:t.locale,catalogLinks:new Set(linkObserved?[t.path]:[])})}
   catch(e){markupError=String(e.message).slice(0,600);}
  }
  const findings=[...errors];
  if(blocked.has(t.path))findings.push("robots-blocks-googlebot");
  if(r.status===200&&htmlMime.test(r.contentType)&&marker===null)findings.push("missing-release-marker");
  if(linkObserved===false)findings.push("missing-followable-catalogue-anchor");
  if(linkObserved===null)findings.push("catalogue-link-evidence-unavailable");
  if(markupError)findings.push("model-discovery-markup");
  rows.push({url:t.url,locale:t.locale,listedInHtmlSitemap:listed,httpStatus:r.status,
   observedRelease:marker,robotsBlocked:blocked.has(t.path),catalogueLinkObserved:linkObserved,
   catalogueErrors:catalogue.errors,findings,markupError,
   conclusion:!listed?"outside-current-inventory-needs-publication-review":
    findings.length?"public-response-or-discovery-issue":"sampled-public-checks-pass-index-status-unknown"});
 }
 // An HTML marker is not an authenticated Cloudflare attestation; compare
 // the exact expected marker and sitemap/robots bytes before/after this probe.
 await root();
 if(await required(robotsUrl,/^text\/plain(?:;|$)/i,256_000)!==robots||
    await required(indexUrl,xmlMime,1_000_000)!==index)throw Error("Robots or sitemap changed during incident probe");
 for(const [url,xml] of documents){
  if(await required(url,xmlMime,SITEMAP_LIMITS.xmlBytes)!==xml)throw Error("HTML sitemap changed during incident probe");
 }
 return {expectedRelease:release,coherentPublicSnapshot:true,checked:rows.length,rows,
  interpretation:"Ordinary public HTTP evidence only; index status, verified Googlebot access, manual actions and Cloudflare deployment attestation require independent evidence. Missing sitemap membership may be intentional. Do not change indexing or publication policy automatically."};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [file,sha,...extra]=process.argv.slice(2);
  if(!file||!sha||extra.length)throw Error("Usage: node site/scripts/model-indexing-incident.mjs private-url-list.json exact-production-sha");
  const result=await probeModelIndexingIncident(JSON.parse(readFileSync(file,"utf8")),{expectedRelease:sha});
  console.log(JSON.stringify(result,null,2));
  if(result.rows.some(r=>r.conclusion!=="sampled-public-checks-pass-index-status-unknown"))process.exitCode=1;
 }catch(e){console.error("Incident probe blocked: "+String(e.message));process.exitCode=2;}
}
