import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";
import {LOCALES, LOCALE_TAGS, localizedPath} from "../src/lib/locales.ts";

const origin="https://tractorvs.com";
const assets=status=>({ASSETS:{fetch:async()=>new Response("original",{status})}});
const visit=(path,options={},status=404)=>worker.fetch(new Request(origin+path,{
  headers:{accept:"text/html"},...options,
}),assets(status));

test("missing page navigation offers three working same-language destinations with HTTP 404",async()=>{
 for(const lang of LOCALES){
  const path=localizedPath(lang,"/tractors/missing-model/");
  const response=await visit(path+"?private=unprinted");
  assert.equal(response.status,404);
  assert.equal(response.headers.get("content-language"),LOCALE_TAGS[lang]);
  assert.equal(response.headers.get("x-robots-tag"),"noindex");
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.equal(response.headers.get("x-content-type-options"),"nosniff");
  assert.match(response.headers.get("content-security-policy"),/default-src 'none';.*frame-ancestors 'none'/);
  const html=await response.text();
  assert.ok(html.includes('<html lang="'+LOCALE_TAGS[lang]+'">'));
  assert.deepEqual([...html.matchAll(/<a href="([^"]+)"/g)].map(match=>match[1]),
    ["/explore/","/tractors/","/"].map(dest=>localizedPath(lang,dest)));
  assert.doesNotMatch(html,/missing-model|private|unprinted/);
 }
});
test("files, API clients, methods and successful pages keep the asset response",async()=>{
 for(const path of ["/missing.js","/api/unlisted","/comparison-data/tr/missing","/images/missing","/.well-known/absent"]){
  assert.equal(await (await visit(path)).text(),"original");
 }
 assert.equal(await (await visit("/tr/missing/",{headers:{accept:"application/json"}})).text(),"original");
 assert.equal(await (await visit("/tr/missing/",{headers:{accept:"text/html;q=0, application/json"}})).text(),"original");
 assert.equal(await (await visit("/tr/missing/",{method:"POST"})).text(),"original");
 assert.equal(await (await visit("/tr/tractors/",{},200)).text(),"original");
 const head=await visit("/tr/missing/",{method:"HEAD"});
 assert.equal(head.status,404);assert.equal(head.headers.get("content-language"),"tr");assert.equal(await head.text(),"");
});
