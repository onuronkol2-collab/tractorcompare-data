import test from "node:test";
import assert from "node:assert/strict";
import {searchEvidenceReview,compareSearchEvidence,analyticsEvidenceReview,pageEvidenceReview,comparePageEvidence} from "../scripts/growth-evidence-review.mjs";
const a="https://tractorvs.com/tr/tractors/example-a/",b="https://tractorvs.com/tr/tractors/example-b/",c="https://tractorvs.com/de/tractors/example-a/";
const row=(url,query="example",impressions=20,clicks=0,position=8)=>({url,query,impressions,clicks,position});
const day=(date,impressions=50,clicks=1,position=9)=>({date,impressions,clicks,position});
const snap=(rows=[row(a)],dailyRows=[day("2026-11-19"),day("2026-11-20")])=>({property:"sc-domain:tractorvs.com",searchType:"web",dimension:"page-query",finalized:true,startDate:"2026-11-19",endDate:"2026-11-20",rows,dailyRows});
test("observed query metrics are not property totals; exact locale and inventory only",()=>{
 const r=searchEvidenceReview(snap([row(a),row(b),row(c),row(a+"?sort=1"),row("https://example.org/"),row("https://tractorvs.com/tr/unknown/"),row(b,"")]),{inventory:[a,b,c]});
 assert.equal(r.observedQueryRows,3);
 assert.equal(r.daily.observedPropertyMetrics.impressions,100);
 assert.deepEqual(r.skipped,{noncanonical:2,notInInventory:1,blankQuery:1});
 assert.equal(r.pages.reduce((n,p)=>n+p.observedQueryMetrics.impressions,0),60);
 assert.equal(r.sameLocaleQueryOverlap.length,1);
 assert.deepEqual(r.sameLocaleQueryOverlap[0].pages.map(p=>p.url),[a,b]);
 assert.equal(r.inventoryChecked,true);
});
test("missing dates remain missing and unobserved page queries never become zero",()=>{
 const previous=snap([row(a),row(b)],[day("2026-11-19")]);
 const current={...snap([row(a, "example",25,2),row(c)]),startDate:"2026-11-21",endDate:"2026-11-22",dailyRows:[day("2026-11-21"),day("2026-11-22")]};
 const incomplete=compareSearchEvidence(previous,current);
 assert.equal(incomplete.comparableObservedDailyWindows,false);
 assert.equal(incomplete.observedPropertyDelta,null);
 assert.equal(incomplete.matchedRows,null);
 assert.deepEqual(incomplete.previousDaily.missingDates,["2026-11-20"]);
 const complete=compareSearchEvidence({...previous,dailyRows:snap().dailyRows},current);
 assert.equal(complete.comparableObservedDailyWindows,true);
 assert.equal(complete.matchedRows.length,1);
 assert.equal(complete.matchedRows[0].clickDelta,2);
 assert.equal(complete.previousOnly,1);
 assert.equal(complete.currentOnly,1);
});
test("nonadjacent or unequal dates cannot be used for a period delta",()=>{
 const other={...snap(),startDate:"2026-11-25",endDate:"2026-11-26",dailyRows:[day("2026-11-25"),day("2026-11-26")]};
 assert.equal(compareSearchEvidence(snap(),other).observedPropertyDelta,null);
});
test("reject bad scope, duplicate observations, invalid dates and metrics",()=>{
 for(const patch of [{finalized:false},{searchType:"image"},{property:"sc-domain:other.example"},{startDate:"2026-02-31"},{rows:[row(a),row(a)]},{rows:[row(a,"test",1,2)]},{dailyRows:[day("2026-11-19"),day("2026-11-19")]},{dailyRows:[day("2026-11-18")]}])
  assert.throws(()=>searchEvidenceReview({...snap(),...patch}));
 assert.throws(()=>searchEvidenceReview(snap(),{inventory:[a,a]}));
 assert.throws(()=>searchEvidenceReview(snap(),{inventory:[a,null]}));
 assert.throws(()=>searchEvidenceReview(snap(),{inventory:[a,0]}));
 assert.throws(()=>searchEvidenceReview(snap(),{lowCtr:1.1}));
});
test("GA4 counts only returned sessions; does not add daily active users",()=>{
 const r=analyticsEvidenceReview({source:"ga4",property:"synthetic",startDate:"2026-11-19",endDate:"2026-11-21",dailyRows:[{date:"2026-11-19",sessions:3,engagedSessions:2,activeUsers:2},{date:"2026-11-21",sessions:5,engagedSessions:3,activeUsers:3}]});
 assert.deepEqual(r.daily.missingDates,["2026-11-20"]);
 assert.equal(r.observedSessions,8);
 assert.equal(r.observedEngagedSessions,5);
 assert.equal("activeUsers" in r,false);
 assert.equal(r.observedEngagementRate,5/8);
});


const pageRow=(url,impressions=20,clicks=0,position=8)=>({url,impressions,clicks,position});
const pageSnapshot=(rows,second=false,dailyRows=null)=>({
 property:"sc-domain:tractorvs.com",searchType:"web",dimension:"page",finalized:true,
 startDate:second?"2026-11-21":"2026-11-19",endDate:second?"2026-11-22":"2026-11-20",
 rows,dailyRows:dailyRows??(second?[day("2026-11-21"),day("2026-11-22")]:[day("2026-11-19"),day("2026-11-20")])
});
test("page-only cohorts separate locales and route types without inferring indexed pages",()=>{
 const root="https://tractorvs.com/";
 const r=pageEvidenceReview(pageSnapshot([pageRow(a),pageRow(c,30),pageRow(root,7),
  pageRow(root+"tr/tractors/"),pageRow(root+"tr/brands/example/"),pageRow(root+"tr/compare/"),
  pageRow(a+"?q=1"),pageRow("https://other.example/")]));
 assert.equal(r.returnedPageRows,8);assert.equal(r.records.length,6);
 assert.equal(r.excluded.noncanonical,2);
 assert.deepEqual(r.cohorts.map(x=>[x.locale,x.pageType]),[
  ["de","model"],["en","home"],["tr","brand"],["tr","catalogue"],["tr","comparison-tool"],["tr","model"]]);
 assert.equal(r.daily.observedPropertyMetrics.impressions,100);
 assert.equal(r.cohorts.reduce((n,x)=>n+x.observedMetrics.impressions,0),117);
});
test("page cohorts keep absent rows separate from explicit observed zero and preserve matched denominators",()=>{
 const prior=pageSnapshot([pageRow(a,100,4),pageRow(b,90,1),pageRow(c,30,1)]);
 const now=pageSnapshot([pageRow(a,0,0,null),pageRow(c,40,2),pageRow("https://tractorvs.com/fr/tractors/new/",4)],true);
 const r=comparePageEvidence(prior,now);
 assert.equal(r.comparableObservedDailyWindows,true);
 assert.deepEqual(r.previousOnly,[b]);
 assert.equal(r.currentOnly.length,1);
 assert.equal(r.matchedRows.length,2);
 assert.equal(r.matchedRows[0].impressionDelta,-100);
 assert.equal(r.matchedRows[0].positionDelta,null);
 assert.deepEqual(r.inspectionCandidates.map(x=>[x.url,x.reason,x.currentImpressions,x.impressionDelta]),[
  [a,"observed-decline",0,-100],[b,"not-returned-current",null,null]]);
 assert.equal(r.matchedCohorts.previous.reduce((n,x)=>n+x.returnedPages,0),2);
 assert.equal(r.inspectionCandidateCount,2);
 assert.equal(comparePageEvidence(prior,now,{inspectionLimit:1}).inspectionCandidates.length,1);
});
test("missing daily evidence blocks decline calculation and inspection ranking",()=>{
 const prior=pageSnapshot([pageRow(a,100)],false,[day("2026-11-19")]);
 const r=comparePageEvidence(prior,pageSnapshot([],true));
 assert.equal(r.comparableObservedDailyWindows,false);assert.equal(r.matchedRows,null);
 assert.equal(r.inspectionCandidates,null);assert.equal(r.observedPropertyDelta,null);
 assert.deepEqual(r.previousOnly,[a]);
});
test("page report validates property, dimensions, metrics, duplicates, inventory and thresholds",()=>{
 const good=pageSnapshot([pageRow(a),pageRow(b)]);
 for(const patch of [{finalized:false},{dimension:"page-query"},{searchType:"image"},{rows:[{...pageRow(a),query:"x"}]},
  {rows:[pageRow(a),pageRow(a)]},{rows:[pageRow(a,1,2)]},{rows:[pageRow(a,-1)]}])
  assert.throws(()=>pageEvidenceReview({...good,...patch}));
 const limited=pageEvidenceReview(good,{inventory:[a]});
 assert.equal(limited.excluded.notInInventory,1);assert.equal(limited.inventoryChecked,true);
 assert.throws(()=>pageEvidenceReview(good,{inventory:[a,a]}));
 assert.throws(()=>comparePageEvidence(good,pageSnapshot([],true),{lossFraction:0}));
 assert.throws(()=>comparePageEvidence(good,pageSnapshot([],true),{inspectionLimit:101}));
});

test("inspection threshold includes exact fractional loss but excludes smaller losses",()=>{
 const previous=pageSnapshot([pageRow(a,100),pageRow(b,100),pageRow(c,100)]);
 const current=pageSnapshot([pageRow(a,93),pageRow(b,94),pageRow(c,50)],true);
 assert.deepEqual(comparePageEvidence(previous,current,{lossFraction:0.07}).inspectionCandidates.map(x=>x.url).sort(),[a,c].sort());
 assert.deepEqual(comparePageEvidence(previous,current).inspectionCandidates.map(x=>x.url),[c]);
});
