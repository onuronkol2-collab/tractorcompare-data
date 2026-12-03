import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyticsEnvironment, isGoogleAccountReferral, exploreAnalyticsPath } from "../src/lib/analytics-environment.ts";

test("only the canonical HTTPS production origin can fetch real analytics", () => {
  for (const path of ["/","/tr/","/ja/compare/?utm_source=chatgpt.com","/fr/tractors/#specs"]) {
    assert.equal(analyticsEnvironment("https://tractorvs.com"+path),"production");
  }
  for (const href of ["https://tractorvs.com.evil.example/","https://tractorvs.com@evil.example/","https://user@tractorvs.com/","https://tractorvs.com:444/","http://tractorvs.com/","https://preview.tractorvs.com/","https://tractorvs.pages.dev/","https://www.tractorvs.com/","not a URL","file:///tmp/test"]) {
    assert.equal(analyticsEnvironment(href),"off",href);
  }
  for (const href of ["http://localhost:4321/","http://127.0.0.1:4173/tr/","http://[::1]:4173/"]) {
    assert.equal(analyticsEnvironment(href),"local-fixture",href);
  }
  assert.equal(analyticsEnvironment("https://localhost.evil.example/"),"off");
});

test("auth callback payloads are never passed to measurement providers", () => {
  for (const suffix of ["?code=fixture","#access_token=fixture&refresh_token=fixture","?token_hash=fixture","#provider_token=fixture","?error_code=fixture","#error_description=fixture","?CODE=fixture"]) {
    assert.equal(analyticsEnvironment("https://tractorvs.com/tr/forum/"+suffix),"off",suffix);
  }
  assert.equal(analyticsEnvironment("https://tractorvs.com/tr/compare/?models=fixture"),"production");
});

test("only the exact Google account origin is classified as an auth referral", () => {
  assert.equal(isGoogleAccountReferral("https://accounts.google.com/"),true);
  for (const ref of ["","https://www.google.com/","https://chatgpt.com/","https://github.com/","https://accounts.google.com.evil.example/","https://accounts.google.com@evil.example/","https://user@accounts.google.com/","https://accounts.google.com:444/","http://accounts.google.com/"]) {
    assert.equal(isGoogleAccountReferral(ref),false,ref);
  }
});

test("every provider checks the environment and local fixtures cannot execute scripts", () => {
  const source = readFileSync(new URL("../src/components/AnalyticsConsent.astro",import.meta.url),"utf8");
  for (const name of ["loadAnalyticsOnlyAfterConsent","loadClarityOnlyAfterConsent","loadCloudflareOnlyAfterConsent"]) {
    assert.ok(source.includes("function "+name+'() {\n    if (environment === "off") return;'));
  }
  assert.equal(source.split('if (environment === "local-fixture") script.type = "application/json";').length-1,3);
  assert.equal(source.split("document.head.appendChild(script);").length-1,3);
  assert.ok(source.includes("isGoogleAccountReferral(document.referrer) ? { ignore_referrer: true } : {}"));
});

test("shared scenario landings are excluded without disabling ordinary routes",()=>{
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const path=(lang==="en"?"":"/"+lang)+"/guides/farm-cost-calculator/";
  for(const origin of ["https://tractorvs.com","http://127.0.0.1:4173"]){
   for(const suffix of ["?field-share=1","#field-scenario-v1=area=10","?field-share=1#farm-scenarios","?field-share=broken"]){
    assert.equal(analyticsEnvironment(origin+path+suffix),"off");
   }
   assert.equal(analyticsEnvironment(origin+path+"#farm-scenarios"),origin.startsWith("https")?"production":"local-fixture");
  }
 }
 assert.equal(analyticsEnvironment("https://tractorvs.com/tr/compare/?field-share=1"),"production");
});

test("standalone forum OAuth errors and recovery markers are excluded in every locale",()=>{
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const path=(lang==="en"?"":"/"+lang)+"/forum/";
  for(const route of [path,path+"published-topic/"]){
   for(const suffix of ["#error=access_denied","?error=fixture","#ERROR=fixture","#type=recovery","?type=RECOVERY"]){
    assert.equal(analyticsEnvironment("https://tractorvs.com"+route+suffix),"off",lang+suffix);
    assert.equal(analyticsEnvironment("http://127.0.0.1:4173"+route+suffix),"off",lang+suffix);
   }
   for(const suffix of ["#forum-compose","#forum-signin","#reply-11111111-2222-4333-8444-555555555555","?q=engine","?type=maintenance"]){
    assert.equal(analyticsEnvironment("https://tractorvs.com"+route+suffix),"production",lang+suffix);
   }
  }
 }
 assert.equal(analyticsEnvironment("https://tractorvs.com/tr/compare/?error=example"),"production");
 assert.equal(analyticsEnvironment("https://tractorvs.com/articles/?type=recovery"),"production");
});

test("private field-share fragments remain excluded before canonical redirects and on wrong paths",()=>{
 for(const path of ["/guides/farm-cost-calculator","/tr/guides/farm-cost-calculator","/pt-br/guides/farm-cost-calculator/"]){
  for(const suffix of ["?field-share=1","?FIELD-SHARE=1","#field-scenario-v1=area=10"])assert.equal(analyticsEnvironment("https://tractorvs.com"+path+suffix),"off");
 }
 for(const path of ["/","/tr/compare/","/articles/"])assert.equal(analyticsEnvironment("https://tractorvs.com"+path+"#field-scenario-v1=area=10"),"off");
 assert.equal(analyticsEnvironment("https://tractorvs.com/compare/?field-share=1"),"production");
});

test("explicit GA4 Explore URL and same-origin referrer values exclude all search parameters and fragments",()=>{
 for(const origin of ["https://tractorvs.com","http://127.0.0.1:4173"]){
  for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
   const path=(lang==="en"?"":"/"+lang)+"/explore";
   for(const suffix of ["","/"]){
    assert.equal(exploreAnalyticsPath(origin+path+suffix+"?q=fixture&utm_source=example#fragment",origin),origin+path+suffix);
   }
  }
  for(const path of ["/en/explore/","/fake/tr/explore/","/tr/explore/other/","/tr/compare/?q=fixture","/explore-other/"]){
   assert.equal(exploreAnalyticsPath(origin+path,origin),undefined,path);
  }
 }
 for(const href of ["","not a URL","https://tractorvs.com.evil.example/tr/explore/?q=fixture","https://user@tractorvs.com/tr/explore/","https://tractorvs.com:444/tr/explore/","http://tractorvs.com/tr/explore/","https://www.google.com/explore/"]){
  assert.equal(exploreAnalyticsPath(href,"https://tractorvs.com"),undefined,href);
 }
 const source=readFileSync(new URL("../src/components/AnalyticsConsent.astro",import.meta.url),"utf8");
 assert.match(source,/exploreAnalyticsPath\(window\.location\.href, window\.location\.origin\)/);
 assert.match(source,/exploreAnalyticsPath\(document\.referrer, window\.location\.origin\)/);
 assert.match(source,/finderLocation \? \{ page_location: finderLocation \}/);
 assert.match(source,/finderReferrer \? \{ page_referrer: finderReferrer \}/);
});
