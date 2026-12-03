// Local-only, read-only incident triage. No provider calls, credentials, or
// index changes. Input receipts are caller-supplied evidence, not attestation.
import {readFileSync,statSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

const ORIGIN="https://tractorvs.com";
const PROPERTY="sc-domain:tractorvs.com";
const MODEL=/^\/(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}\/$/;
const SHA=/^[a-f0-9]{40}$/;
const DAY=86400000;
const MAX_ROWS=30;
const MAX_BYTES=2_000_000;
const VERDICTS=new Set(["VERDICT_UNSPECIFIED","PASS","PARTIAL","FAIL","NEUTRAL"]);
const ROBOTS=new Set(["ROBOTS_TXT_STATE_UNSPECIFIED","ALLOWED","DISALLOWED"]);
const INDEXING=new Set(["INDEXING_STATE_UNSPECIFIED","INDEXING_ALLOWED","BLOCKED_BY_META_TAG","BLOCKED_BY_HTTP_HEADER","BLOCKED_BY_ROBOTS_TXT"]);
const FETCH=new Set(["PAGE_FETCH_STATE_UNSPECIFIED","SUCCESSFUL","SOFT_404","BLOCKED_ROBOTS_TXT","NOT_FOUND","ACCESS_DENIED","SERVER_ERROR","REDIRECT_ERROR","ACCESS_FORBIDDEN","BLOCKED_4XX","INTERNAL_CRAWL_ERROR","INVALID_URL"]);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
function modelUrl(value){
 if(typeof value!=="string"||value.length>500)throw Error("Invalid model URL");
 let u;try{u=new URL(value)}catch{throw Error("Invalid model URL");}
 if(u.origin!==ORIGIN||u.href!==value||u.username||u.password||u.search||u.hash||!MODEL.test(u.pathname))throw Error("Expected exact canonical model URL");
 return value;
}
function utc(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value))throw Error("Expected UTC receipt timestamp");
 const t=Date.parse(value);
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,19)!==value.slice(0,19))throw Error("Invalid UTC receipt timestamp");
 return t;
}
function observedEnum(value,allowed){return allowed.has(value)?value:null;}
function publicRows(receipt,expectedRelease,now,maxAgeMs){
 if(!object(receipt)||!object(receipt.report))throw Error("Missing public probe receipt");
 const captured=utc(receipt.capturedAt);
 if(captured>now)throw Error("Future public probe receipt");
 const report=receipt.report;
 if(report.expectedRelease!==expectedRelease||report.coherentPublicSnapshot!==true||!Array.isArray(report.rows)||!report.rows.length||report.rows.length>MAX_ROWS||report.checked!==report.rows.length)throw Error("Incoherent public report or wrong release");
 const rows=new Map();
 for(const r of report.rows){
  if(!object(r))throw Error("Invalid public row");
  const url=modelUrl(r.url);
  if(rows.has(url)||typeof r.listedInHtmlSitemap!=="boolean"||typeof r.robotsBlocked!=="boolean"||!(r.catalogueLinkObserved===null||typeof r.catalogueLinkObserved==="boolean")||!Number.isInteger(r.httpStatus)||r.httpStatus<100||r.httpStatus>599||!Array.isArray(r.findings)||r.findings.some(x=>typeof x!=="string"||!x.trim())||!(r.observedRelease===null||r.observedRelease===expectedRelease))throw Error("Invalid or duplicate public row");
  const issue=r.httpStatus!==200||r.observedRelease!==expectedRelease||r.robotsBlocked||r.catalogueLinkObserved!==true||r.findings.length>0;
  rows.set(url,{r,issue});
 }
 return {rows,captured,fresh:now-captured<=maxAgeMs};
}
function googleRows(snapshot,targets,now){
 if(!object(snapshot)||snapshot.source!=="google-url-inspection-api"||snapshot.siteUrl!==PROPERTY||!Array.isArray(snapshot.rows)||snapshot.rows.length>MAX_ROWS)throw Error("Expected indexed Search Console API receipts for the exact property");
 const rows=new Map();
 for(const r of snapshot.rows){
  if(!object(r))throw Error("Invalid inspection row");
  const url=modelUrl(r.inspectionUrl);
  if(!targets.has(url)||rows.has(url))throw Error("Unrequested or duplicate inspection URL");
  const inspected=utc(r.inspectedAt);
  if(inspected>now)throw Error("Future inspection receipt");
  if(!object(r.response)||!object(r.response.inspectionResult))throw Error("Missing URL Inspection response");
  const status=r.response.inspectionResult.indexStatusResult;
  if(status!==undefined&&!object(status))throw Error("Malformed index status result");
  let lastCrawl=null;
  if(status?.lastCrawlTime!==undefined){
   lastCrawl=utc(status.lastCrawlTime);
   if(lastCrawl>inspected)throw Error("Crawl time later than inspection receipt");
  }
  rows.set(url,{status:status??null,inspected,lastCrawl});
 }
 return rows;
}
function inspectGoogle(url,entry,now,maxAgeMs,releaseAt){
 if(!entry)return {state:"inspection-not-supplied",fresh:false,findings:[],crawlTiming:"unknown"};
 const s=entry.status??{};
 const verdict=observedEnum(s.verdict,VERDICTS),robots=observedEnum(s.robotsTxtState,ROBOTS),indexing=observedEnum(s.indexingState,INDEXING),fetch=observedEnum(s.pageFetchState,FETCH);
 const googleCanonical=typeof s.googleCanonical==="string"&&s.googleCanonical.length?s.googleCanonical:null;
 const userCanonical=typeof s.userCanonical==="string"&&s.userCanonical.length?s.userCanonical:null;
 const findings=[];
 if(robots==="DISALLOWED"||fetch==="BLOCKED_ROBOTS_TXT"||indexing==="BLOCKED_BY_ROBOTS_TXT")findings.push("google-reported-robots-block");
 if(indexing==="BLOCKED_BY_META_TAG"||indexing==="BLOCKED_BY_HTTP_HEADER")findings.push("google-reported-noindex");
 if(["ACCESS_DENIED","ACCESS_FORBIDDEN","BLOCKED_4XX"].includes(fetch))findings.push("google-reported-access-failure");
 if(["SOFT_404","NOT_FOUND","SERVER_ERROR","REDIRECT_ERROR","INTERNAL_CRAWL_ERROR","INVALID_URL"].includes(fetch))findings.push("google-reported-fetch-failure");
 if(userCanonical!==null&&userCanonical!==url)findings.push("google-reported-different-declared-canonical");
 if(googleCanonical!==null&&googleCanonical!==url)findings.push("google-selected-different-canonical");
 const fresh=now-entry.inspected<=maxAgeMs;
 const crawlTiming=entry.lastCrawl===null||releaseAt===null?"unknown":entry.lastCrawl<releaseAt?"before-current-release":"at-or-after-release-time";
 const completePass=verdict==="PASS"&&robots==="ALLOWED"&&indexing==="INDEXING_ALLOWED"&&fetch==="SUCCESSFUL"&&googleCanonical===url&&userCanonical===url&&findings.length===0;
 let state="unclassified-index-status";
 if(!entry.status)state="missing-index-status";
 else if(findings.length)state="google-indexed-snapshot-reports-issue";
 else if(completePass)state="google-indexed-snapshot-reports-canonical-pass";
 else if(verdict==="FAIL"||verdict==="NEUTRAL")state="google-indexed-snapshot-reports-exclusion";
 return {state,fresh,findings,verdict,robots,indexing,fetch,googleCanonical,userCanonical,crawlTiming,
  inspectedAt:new Date(entry.inspected).toISOString(),lastCrawlTime:entry.lastCrawl===null?null:new Date(entry.lastCrawl).toISOString()};
}
export function triageGoogleIndexEvidence(publicReceipt,inspectionSnapshot,{expectedRelease,asOf,releasePublishedAt=null,maxAgeMs=DAY}={}){
 if(typeof expectedRelease!=="string"||!SHA.test(expectedRelease))throw Error("Expected exact production SHA");
 const now=utc(asOf);
 if(!Number.isSafeInteger(maxAgeMs)||maxAgeMs<1||maxAgeMs>7*DAY)throw Error("Invalid receipt age limit");
 const releaseAt=releasePublishedAt===null?null:utc(releasePublishedAt);
 if(releaseAt!==null&&releaseAt>now)throw Error("Future release timestamp");
 const p=publicRows(publicReceipt,expectedRelease,now,maxAgeMs);
 if(releaseAt!==null&&p.captured<releaseAt)throw Error("Public probe predates supplied release time");
 const g=googleRows(inspectionSnapshot,p.rows,now);
 const rows=[];
 for(const [url,{r,issue}] of p.rows){
  const google=inspectGoogle(url,g.get(url),now,maxAgeMs,releaseAt);
  let priority;
  if(!p.fresh)priority="refresh-public-probe";
  else if(!r.listedInHtmlSitemap)priority="review-current-publication-eligibility";
  else if(issue)priority="investigate-current-public-response-or-discovery";
  else if(!google.fresh)priority="obtain-current-index-inspection";
  else if(google.findings.length)priority="compare-google-reported-issue-with-live-google-test-and-verified-crawler";
  else if(google.state==="google-indexed-snapshot-reports-exclusion")priority="review-google-exclusion-and-content-quality";
  else if(google.state==="google-indexed-snapshot-reports-canonical-pass")priority="google-index-snapshot-pass-investigate-ranking-and-live-state";
  else priority="resolve-unknown-google-index-status";
  rows.push({url,listedInHtmlSitemap:r.listedInHtmlSitemap,publicProbeFresh:p.fresh,publicIssueObserved:issue,google,priority});
 }
 const counts={};
 for(const r of rows)counts[r.priority]=(counts[r.priority]??0)+1;
 return {expectedRelease,asOf,publicProbeCapturedAt:new Date(p.captured).toISOString(),counts,rows,
  interpretation:"Caller-supplied receipts, not authenticated provider evidence. Google API describes indexed state, not a live Googlebot test. A recent inspection may describe an old crawl; crawl timing is not release-SHA proof. Missing rows are unknown. No URL is proven deindexed, ranked, currently accessible to Googlebot, or eligible for publication solely by this report. Never change robots, noindex, canonical, WAF, or publication policy automatically."};
}
function readPrivate(path){
 const st=statSync(path);
 if(!st.isFile()||st.size>MAX_BYTES)throw Error("Expected bounded local JSON file");
 const bytes=readFileSync(path);
 if(bytes.length>MAX_BYTES)throw Error("Private input exceeds size limit");
 return JSON.parse(bytes.toString("utf8"));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [publicPath,googlePath,expectedRelease,asOf,releasePublishedAt,...extra]=process.argv.slice(2);
  if(!publicPath||!googlePath||!expectedRelease||!asOf||extra.length)throw Error("Usage: node site/scripts/google-index-evidence-triage.mjs private-public.json private-google.json exact-sha as-of-UTC [release-published-UTC]");
  console.log(JSON.stringify(triageGoogleIndexEvidence(readPrivate(publicPath),readPrivate(googlePath),{expectedRelease,asOf,releasePublishedAt:releasePublishedAt??null}),null,2));
 }catch{console.error("Index evidence triage refused invalid or unavailable input. Check private receipt schema, exact release, timestamps and unique URL identities.");process.exitCode=2;}
}
