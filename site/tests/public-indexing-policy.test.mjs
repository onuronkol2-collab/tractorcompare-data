import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PUBLIC_ORIGIN,productionIndexingEnabled} from "../src/lib/public-indexing-policy.mjs";
test("production indexing needs explicit flag, exact canonical site, and approved page",()=>{
 for(const site of [PUBLIC_ORIGIN,PUBLIC_ORIGIN+"/",new URL(PUBLIC_ORIGIN)]){
  assert.equal(productionIndexingEnabled("true",site),true);
  assert.equal(productionIndexingEnabled("true",site,false),false);
  for(const flag of [undefined,"false","TRUE",true])assert.equal(productionIndexingEnabled(flag,site),false);
 }
 for(const site of [undefined,null,"","http://tractorvs.com","https://www.tractorvs.com","https://tractorvs.com.evil.example","https://tractorvs.com:8443","https://tractorvs.com/tr/","https://tractorvs.com/?q=1","https://tractorvs.com/#x","https://u@tractorvs.com/","https://preview.tractorvs.com",new URL("https://example.org")])
  assert.equal(productionIndexingEnabled("true",site),false,String(site));
});
test("HTML and all sitemap/robots generators share the production policy",()=>{
 for(const file of ["astro.config.mjs","src/layouts/SiteLayout.astro","src/pages/robots.txt.ts","src/pages/image-sitemap.xml.ts","src/pages/forum-sitemap.xml.ts"]){
  const source=readFileSync(new URL("../"+file,import.meta.url),"utf8");
  assert.match(source,/import \{productionIndexingEnabled\}/);
  assert.match(source,/productionIndexingEnabled\((?:process|import\.meta)\.env\.PUBLIC_INDEXING_ENABLED,/);
 }
});

test("preview and noindex pages do not emit search graph claims",()=>{
 const layout=readFileSync(new URL("../src/layouts/SiteLayout.astro",import.meta.url),"utf8");
 assert.ok(layout.includes('{indexingEnabled && structuredJson && <script type="application/ld+json"'));
});
