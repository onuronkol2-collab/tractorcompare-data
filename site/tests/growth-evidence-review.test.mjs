import test from "node:test";
import assert from "node:assert/strict";
import {searchEvidenceReview,compareSearchEvidence,analyticsEvidenceReview} from "../scripts/growth-evidence-review.mjs";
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
