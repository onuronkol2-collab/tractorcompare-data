import test from "node:test";
import assert from "node:assert/strict";
import {triageGoogleIndexEvidence} from "../scripts/google-index-evidence-triage.mjs";
const sha="a".repeat(40),url="https://tractorvs.com/tr/tractors/synthetic-model-aabbccdd/",other="https://tractorvs.com/tractors/other-model-11223344/";
const now="2026-12-03T19:00:00Z",published="2026-12-03T18:00:00Z";
const row=(over={})=>({url,listedInHtmlSitemap:true,robotsBlocked:false,catalogueLinkObserved:true,httpStatus:200,observedRelease:sha,findings:[],...over});
const pub=(rows=[row()],capturedAt="2026-12-03T18:55:00Z")=>({capturedAt,report:{expectedRelease:sha,coherentPublicSnapshot:true,checked:rows.length,rows}});
const status=(over={})=>({verdict:"PASS",robotsTxtState:"ALLOWED",indexingState:"INDEXING_ALLOWED",pageFetchState:"SUCCESSFUL",googleCanonical:url,userCanonical:url,lastCrawlTime:"2026-12-02T12:00:00Z",...over});
const entry=(over={})=>({inspectionUrl:url,inspectedAt:"2026-12-03T18:56:00Z",response:{inspectionResult:{indexStatusResult:status()}},...over});
const g=(rows=[entry()])=>({source:"google-url-inspection-api",siteUrl:"sc-domain:tractorvs.com",rows});
const run=(p=pub(),snapshot=g(),options={})=>triageGoogleIndexEvidence(p,snapshot,{expectedRelease:sha,asOf:now,releasePublishedAt:published,...options});
test("canonical indexed snapshot with old crawl is not live Googlebot or release proof",()=>{
 const x=run().rows[0];
 assert.equal(x.priority,"google-index-snapshot-pass-investigate-ranking-and-live-state");
 assert.equal(x.google.crawlTiming,"before-current-release");
 assert.match(run().interpretation,/not a live Googlebot test/);
});
test("Google historical noindex differs from a currently clean public probe",()=>{
 const e=entry({response:{inspectionResult:{indexStatusResult:status({verdict:"NEUTRAL",indexingState:"BLOCKED_BY_HTTP_HEADER",googleCanonical:undefined})}}});
 const x=run(pub(),g([e])).rows[0];
 assert.equal(x.priority,"compare-google-reported-issue-with-live-google-test-and-verified-crawler");
 assert.deepEqual(x.google.findings,["google-reported-noindex"]);
 assert.equal(x.publicIssueObserved,false);
});
test("current public issue takes precedence over previously passing index snapshot",()=>{
 const x=run(pub([row({httpStatus:403,observedRelease:null,findings:["http-status"]})])).rows[0];
 assert.equal(x.priority,"investigate-current-public-response-or-discovery");
});
test("outside sitemap may be intentional and is never an automatic indexing fix",()=>{
 assert.equal(run(pub([row({listedInHtmlSitemap:false})])).rows[0].priority,"review-current-publication-eligibility");
});
test("no Google receipt or stale inspection cannot produce index claim",()=>{
 assert.equal(run(pub(),g([])).rows[0].priority,"obtain-current-index-inspection");
 const stale=entry({inspectedAt:"2026-12-02T18:00:00Z"});
 assert.equal(run(pub(),g([stale])).rows[0].priority,"obtain-current-index-inspection");
});
test("missing status and new enum do not silently pass",()=>{
 const missing=entry({response:{inspectionResult:{}}});
 assert.equal(run(pub(),g([missing])).rows[0].priority,"resolve-unknown-google-index-status");
 const unknown=entry({response:{inspectionResult:{indexStatusResult:status({pageFetchState:"FUTURE_VALUE"})}}});
 assert.equal(run(pub(),g([unknown])).rows[0].priority,"resolve-unknown-google-index-status");
});
test("canonical disagreement, robots and access failures are separate reported observations",()=>{
 const x=entry({response:{inspectionResult:{indexStatusResult:status({robotsTxtState:"DISALLOWED",pageFetchState:"ACCESS_FORBIDDEN",googleCanonical:other})}}});
 assert.deepEqual(run(pub(),g([x])).rows[0].google.findings,["google-reported-robots-block","google-reported-access-failure","google-selected-different-canonical"]);
});
test("wrong property, mixed release, duplicate or unrequested URL rejected",()=>{
 assert.throws(()=>run(pub(),{...g(),siteUrl:"sc-domain:example.com"}));
 assert.throws(()=>run(pub([row({observedRelease:"b".repeat(40)})])));
 assert.throws(()=>run(pub([row(),row()])));
 assert.throws(()=>run(pub(),g([entry(),entry()])));
 assert.throws(()=>run(pub(),g([entry({inspectionUrl:other})])));
});
test("malformed, future and pre-release timestamps rejected; missing crawl stays unknown",()=>{
 assert.throws(()=>run(pub([row()],"2026-11-31T18:00:00Z")));
 assert.throws(()=>run(pub([row()],"2026-12-03T17:00:00Z")));
 assert.throws(()=>run(pub(),g([entry({inspectedAt:"2026-12-03T19:01:00Z"})])));
 const missing=entry({response:{inspectionResult:{indexStatusResult:status({lastCrawlTime:undefined})}}});
 assert.equal(run(pub(),g([missing])).rows[0].google.crawlTiming,"unknown");
});
test("stale public receipt cannot prioritize an apparent current defect",()=>{
 const stale=pub([row({httpStatus:404,observedRelease:null})],"2026-12-02T18:00:00Z");
 assert.equal(run(stale,g(),{releasePublishedAt:null}).rows[0].priority,"refresh-public-probe");
});
test("private or noncanonical model paths and inconsistent receipt count are rejected",()=>{
 assert.throws(()=>run(pub([row({url:url+"?private=value"})]),g([])));
 const x=pub();x.report.checked=2;assert.throws(()=>run(x));
});
