/** Read-only, local analysis of explicitly selected first-party reports.
 * No network, external calls, rank forecasts, automatic edits or persistent output.
 * Query/page rows are a returned sample, not site totals or keyword volume.
 * Keep real input/output outside Git and public build directories. */
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const ORIGIN="https://tractorvs.com";
const LOCALES=new Set(["tr","zh","hi","pt-br","fr","de","ru","ja","es"]);
const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function datesBetween(start,end){
 if(!validDate(start)||!validDate(end)||start>end)throw Error("Invalid reporting window");
 const count=(Date.parse(end)-Date.parse(start))/86400000+1;
 if(count>90)throw Error("Review windows are limited to 90 days");
 return Array.from({length:count},(_,i)=>new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10));
}
function canonicalSyntax(value){
 if(typeof value!=="string")return null;
 try{
  const u=new URL(value);
  if(u.origin!==ORIGIN||u.username||u.password||u.search||u.hash||u.href!==value||!/^\/(?:[a-zA-Z0-9._~-]+\/)*$/.test(u.pathname)||u.pathname.split("/").some(s=>s==="."||s===".."))return null;
  if(/^\/(?:language|404)(?:\/|$)/.test(u.pathname))return null;
  return value;
 }catch{return null;}
}
function localeFor(url){const segment=new URL(url).pathname.split("/")[1];return LOCALES.has(segment)?segment:"en";}
const natural=n=>Number.isSafeInteger(n)&&n>=0;
function searchMetrics(row){
 if(!natural(row.clicks)||!natural(row.impressions)||row.clicks>row.impressions||!(row.impressions===0?(row.position===0||row.position===null):Number.isFinite(row.position)&&row.position>=1))
  throw Error("Invalid Search Console metrics");
 return {clicks:row.clicks,impressions:row.impressions,position:row.position};
}
function totals(rows){
 const clicks=rows.reduce((a,b)=>a+b.clicks,0),impressions=rows.reduce((a,b)=>a+b.impressions,0);
 return {clicks,impressions,ctr:impressions?clicks/impressions:null,position:impressions?rows.reduce((a,b)=>a+(b.impressions?b.position*b.impressions:0),0)/impressions:null};
}
function dailyCoverage(rows,days,metricParser){
 if(!Array.isArray(rows))throw Error("Expected daily rows");
 const set=new Set(days),seen=new Map();
 for(const row of rows){
  if(!row||!set.has(row.date)||seen.has(row.date))throw Error("Duplicate or out-of-window daily record");
  seen.set(row.date,metricParser(row));
 }
 return {rows:[...seen.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,m])=>({date,...m})),observedDays:seen.size,missingDates:days.filter(d=>!seen.has(d)),requestedDays:days.length};
}
function exactKey(row){return JSON.stringify([row.url,row.query]);}
export function searchEvidenceReview(snapshot,{minImpressions=10,lowCtr=0.02,inventory=null}={}){
 if(!Number.isSafeInteger(minImpressions)||minImpressions<1||!Number.isFinite(lowCtr)||lowCtr<0||lowCtr>1)throw Error("Invalid editorial review thresholds");
 if(!snapshot||snapshot.property!=="sc-domain:tractorvs.com"||snapshot.searchType!=="web"||snapshot.dimension!=="page-query"||snapshot.finalized!==true||!Array.isArray(snapshot.rows)||!Array.isArray(snapshot.dailyRows))throw Error("Expected a finalized Search Console web page-query snapshot and separate daily property rows");
 const days=datesBetween(snapshot.startDate,snapshot.endDate);
 const daily=dailyCoverage(snapshot.dailyRows,days,searchMetrics);
 if(inventory!==null&&(!Array.isArray(inventory)||inventory.some(u=>typeof u!=="string"||canonicalSyntax(u)!==u)||new Set(inventory).size!==inventory.length))throw Error("Invalid supplied canonical inventory");
 const approved=inventory===null?null:new Set(inventory);
 const pairs=new Map(),skipped={noncanonical:0,notInInventory:0,blankQuery:0};
 for(const row of snapshot.rows){
  if(!row||typeof row.query!=="string")throw Error("Invalid query row");
  const metrics=searchMetrics(row);
  const url=canonicalSyntax(row.url);
  if(!url){skipped.noncanonical++;continue;}
  if(approved&&!approved.has(url)){skipped.notInInventory++;continue;}
  if(!row.query.trim()){skipped.blankQuery++;continue;}
  const record={url,query:row.query,locale:localeFor(url),...metrics};
  const key=exactKey(record);
  if(pairs.has(key))throw Error("Duplicate page-query row; export one dimension scope");
  pairs.set(key,record);
 }
 const records=[...pairs.values()];
 const review=records.filter(r=>r.impressions>=minImpressions&&r.clicks/r.impressions<=lowCtr).map(r=>({...r,ctr:r.clicks/r.impressions,
  action:r.position<=15?"snippet-intent-and-visible-evidence":r.position<=30?"content-and-contextual-discovery":"intent-research"}));
 review.sort((a,b)=>Number(a.position>15)-Number(b.position>15)||b.impressions-a.impressions||a.position-b.position||a.url.localeCompare(b.url)||a.query.localeCompare(b.query));
 const reviewCounts=new Map();
 for(const row of review)reviewCounts.set(row.url,(reviewCounts.get(row.url)??0)+1);
 const byPage=new Map(),byLocaleQuery=new Map();
 for(const r of records){
  const page=byPage.get(r.url)??[];page.push(r);byPage.set(r.url,page);
  if(r.impressions>0){const key=JSON.stringify([r.locale,r.query]),entries=byLocaleQuery.get(key)??[];entries.push(r);byLocaleQuery.set(key,entries);}
 }
 const pages=[...byPage.entries()].map(([url,rows])=>({url,locale:localeFor(url),observedQueryRows:rows.length,observedQueryMetrics:totals(rows),reviewQueryRows:reviewCounts.get(url)??0})).sort((a,b)=>b.reviewQueryRows-a.reviewQueryRows||b.observedQueryMetrics.impressions-a.observedQueryMetrics.impressions||a.url.localeCompare(b.url));
 const sameLocaleQueryOverlap=[...byLocaleQuery.values()].filter(rows=>rows.length>1&&rows.reduce((a,b)=>a+b.impressions,0)>=minImpressions).map(rows=>({locale:rows[0].locale,query:rows[0].query,pages:rows.map(({url,impressions,clicks,position})=>({url,impressions,clicks,position})).sort((a,b)=>b.impressions-a.impressions||a.url.localeCompare(b.url))}));
 return {property:snapshot.property,startDate:snapshot.startDate,endDate:snapshot.endDate,finalized:true,inventoryChecked:approved!==null,
  daily:{...daily,observedPropertyMetrics:totals(daily.rows)},observedQueryRows:records.length,skipped,records,pages,review,sameLocaleQueryOverlap,
  interpretation:"Returned rows only. Missing dates and query rows are not zeros. Query-level page sums are not property totals. Multiple pages for a query are not proof of cannibalization. Page language is not country. Thresholds are editorial heuristics, not ranking forecasts."};
}
export function compareSearchEvidence(previous,current,options={}){
 const a=searchEvidenceReview(previous,options),b=searchEvidenceReview(current,options);
 const adjacent=Date.parse(b.startDate)===Date.parse(a.endDate)+86400000;
 const equal=a.daily.requestedDays===b.daily.requestedDays;
 const coverage=adjacent&&equal&&!a.daily.missingDates.length&&!b.daily.missingDates.length;
 const former=new Map(a.records.map(r=>[exactKey(r),r]));
 const next=new Map(b.records.map(r=>[exactKey(r),r]));
 const matched=coverage?b.records.filter(r=>former.has(exactKey(r))).map(r=>{
  const p=former.get(exactKey(r));
  return {url:r.url,query:r.query,previous:{clicks:p.clicks,impressions:p.impressions,position:p.position},current:{clicks:r.clicks,impressions:r.impressions,position:r.position},
   clickDelta:r.clicks-p.clicks,impressionDelta:r.impressions-p.impressions,positionDelta:r.impressions&&p.impressions?r.position-p.position:null};
 }):null;
 return {comparableObservedDailyWindows:coverage,adjacent,equalLength:equal,
  previousDaily:a.daily,currentDaily:b.daily,matchedRows:matched,
  previousOnly:a.records.filter(r=>!next.has(exactKey(r))).length,currentOnly:b.records.filter(r=>!former.has(exactKey(r))).length,
  observedPropertyDelta:coverage?{clicks:b.daily.observedPropertyMetrics.clicks-a.daily.observedPropertyMetrics.clicks,impressions:b.daily.observedPropertyMetrics.impressions-a.daily.observedPropertyMetrics.impressions}:null,
  interpretation:"Even complete returned dates are not independent proof of collection health. No missing row becomes zero; no causality or site-visitor claim."};
}

/** Page-only exports have different aggregation semantics than property totals
 * or page-query reports. Missing rows are inspection candidates, never zero. */
function pageTypeFor(url){
 const pieces=new URL(url).pathname.split("/").filter(Boolean);
 if(LOCALES.has(pieces[0]))pieces.shift();
 if(!pieces.length)return "home";
 if(pieces[0]==="tractors")return pieces.length===2?"model":"catalogue";
 if(pieces[0]==="brands")return pieces.length===2?"brand":"brand-directory";
 if(pieces[0]==="compare")return pieces.length===1?"comparison-tool":"editorial-comparison";
 if(pieces[0]==="guides")return "guide";
 if(pieces[0]==="articles"||pieces[0]==="reviews")return "editorial";
 if(pieces[0]==="forum")return "community";
 return "other";
}
function pageCohorts(records){
 const groups=new Map();
 for(const row of records){
  const key=row.locale+"|"+row.pageType;
  const group=groups.get(key)??[];
  group.push(row);groups.set(key,group);
 }
 return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>({
  locale:key.split("|")[0],pageType:key.split("|")[1],returnedPages:rows.length,
  pagesWithImpressions:rows.filter(r=>r.impressions>0).length,observedMetrics:totals(rows)
 }));
}
export function pageEvidenceReview(snapshot,{inventory=null}={}){
 if(!snapshot||snapshot.property!=="sc-domain:tractorvs.com"||snapshot.searchType!=="web"||snapshot.dimension!=="page"||snapshot.finalized!==true||!Array.isArray(snapshot.rows)||!Array.isArray(snapshot.dailyRows))
  throw Error("Expected finalized web page-only rows and separate daily property rows");
 const days=datesBetween(snapshot.startDate,snapshot.endDate);
 const daily=dailyCoverage(snapshot.dailyRows,days,searchMetrics);
 if(inventory!==null&&(!Array.isArray(inventory)||inventory.some(u=>canonicalSyntax(u)!==u||typeof u!=="string")||new Set(inventory).size!==inventory.length))
  throw Error("Invalid supplied canonical inventory");
 const approved=inventory===null?null:new Set(inventory);
 const pages=new Map(),seen=new Set(),excluded={noncanonical:0,notInInventory:0};
 for(const row of snapshot.rows){
  if(!row||typeof row!=="object"||Object.hasOwn(row,"query")||typeof row.url!=="string")throw Error("Invalid page-only row");
  const metrics=searchMetrics(row);
  if(seen.has(row.url))throw Error("Duplicate page row; export a single dimension scope");
  seen.add(row.url);
  const url=canonicalSyntax(row.url);
  if(!url){excluded.noncanonical++;continue;}
  if(approved&&!approved.has(url)){excluded.notInInventory++;continue;}
  pages.set(url,{url,locale:localeFor(url),pageType:pageTypeFor(url),...metrics});
 }
 const records=[...pages.values()];
 return {property:snapshot.property,startDate:snapshot.startDate,endDate:snapshot.endDate,finalized:true,
  inventoryChecked:approved!==null,daily:{...daily,observedPropertyMetrics:totals(daily.rows)},
  returnedPageRows:snapshot.rows.length,excluded,records,cohorts:pageCohorts(records),
  interpretation:"Page-only returned observations; absent rows and dates are not zeros. Page sums are not property totals, and returned URLs are not a count of indexed pages."};
}
export function comparePageEvidence(previous,current,{inventory=null,minImpressions=10,lossFraction=0.5,inspectionLimit=30}={}){
 if(!Number.isSafeInteger(minImpressions)||minImpressions<1||!Number.isFinite(lossFraction)||lossFraction<=0||lossFraction>1||!Number.isSafeInteger(inspectionLimit)||inspectionLimit<1||inspectionLimit>100)
  throw Error("Invalid page inspection thresholds");
 const a=pageEvidenceReview(previous,{inventory}),b=pageEvidenceReview(current,{inventory});
 const adjacent=Date.parse(b.startDate)===Date.parse(a.endDate)+86400000;
 const equalLength=a.daily.requestedDays===b.daily.requestedDays;
 const comparable=adjacent&&equalLength&&!a.daily.missingDates.length&&!b.daily.missingDates.length;
 const former=new Map(a.records.map(r=>[r.url,r])),next=new Map(b.records.map(r=>[r.url,r]));
 const previousOnly=a.records.filter(r=>!next.has(r.url));
 const currentOnly=b.records.filter(r=>!former.has(r.url));
 const matched=a.records.filter(r=>next.has(r.url)).map(p=>{
  const n=next.get(p.url);
  return {url:p.url,locale:p.locale,pageType:p.pageType,previous:p,current:n,
   impressionDelta:n.impressions-p.impressions,clickDelta:n.clicks-p.clicks,
   positionDelta:n.impressions&&p.impressions?n.position-p.position:null};
 });
 const candidates=comparable?[
  ...matched.filter(r=>r.previous.impressions>=minImpressions&&-r.impressionDelta/r.previous.impressions>=lossFraction).map(r=>({
   url:r.url,locale:r.locale,pageType:r.pageType,reason:"observed-decline",previousImpressions:r.previous.impressions,currentImpressions:r.current.impressions,
   impressionDelta:r.impressionDelta})),
  ...previousOnly.filter(r=>r.impressions>=minImpressions).map(r=>({
   url:r.url,locale:r.locale,pageType:r.pageType,reason:"not-returned-current",previousImpressions:r.impressions,currentImpressions:null,impressionDelta:null}))
 ].sort((x,y)=>y.previousImpressions-x.previousImpressions||x.url.localeCompare(y.url)):null;
 return {comparableObservedDailyWindows:comparable,adjacent,equalLength,previous:a,current:b,
  matchedRows:comparable?matched:null,previousOnly:previousOnly.map(r=>r.url),currentOnly:currentOnly.map(r=>r.url),
  matchedCohorts:comparable?{previous:pageCohorts(matched.map(r=>r.previous)),current:pageCohorts(matched.map(r=>r.current))}:null,
  observedPropertyDelta:comparable?{clicks:b.daily.observedPropertyMetrics.clicks-a.daily.observedPropertyMetrics.clicks,impressions:b.daily.observedPropertyMetrics.impressions-a.daily.observedPropertyMetrics.impressions}:null,
  inspectionCandidates:candidates?candidates.slice(0,inspectionLimit):null,inspectionCandidateCount:candidates?.length??null,
  interpretation:"Use returned-page and matched-page cohorts separately. Missing current rows require inspection, not a zero or deindexing claim. Thresholds rank investigation only. Actual Google URL Inspection, coverage and crawler evidence remain required."};
}

export function analyticsEvidenceReview(snapshot){
 if(!snapshot||snapshot.source!=="ga4"||typeof snapshot.property!=="string"||!snapshot.property.trim())throw Error("Expected GA4 property snapshot");
 const days=datesBetween(snapshot.startDate,snapshot.endDate);
 const parse=row=>{
  if(!natural(row.sessions)||!natural(row.engagedSessions)||row.engagedSessions>row.sessions)throw Error("Invalid GA4 session metrics");
  return {sessions:row.sessions,engagedSessions:row.engagedSessions};
 };
 const daily=dailyCoverage(snapshot.dailyRows,days,parse);
 const sessions=daily.rows.reduce((a,b)=>a+b.sessions,0),engagedSessions=daily.rows.reduce((a,b)=>a+b.engagedSessions,0);
 return {property:snapshot.property,startDate:snapshot.startDate,endDate:snapshot.endDate,daily,observedSessions:sessions,observedEngagedSessions:engagedSessions,observedEngagementRate:sessions?engagedSessions/sessions:null,
  interpretation:"Observed GA4 sessions only. Do not sum daily unique users as period users, infer missing dates as zero, equate search clicks with sessions, or treat AI channel attribution as proof of citations."};
}
// Local stdout only. The caller controls where to keep the private inputs/results.
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(![1,2].includes(args.length))throw Error("Usage: node growth-evidence-review.mjs current-private.json [previous-private.json]");
 const current=JSON.parse(readFileSync(args[0],"utf8"));
 const previous=args.length===2?JSON.parse(readFileSync(args[1],"utf8")):null;
 const result=args.length===2?(current.dimension==="page"?comparePageEvidence(previous,current):compareSearchEvidence(previous,current)):
  current.source==="ga4"?analyticsEvidenceReview(current):current.dimension==="page"?pageEvidenceReview(current):searchEvidenceReview(current);
 console.log(JSON.stringify(result,null,2));
}
