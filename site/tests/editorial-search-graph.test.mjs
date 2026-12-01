import test from "node:test";
import assert from "node:assert/strict";
import {inspectEditorialSearchGraph} from "../scripts/editorial-search-graph.mjs";
const root="https://tractorvs.com/",doc=nodes=>'<html><head><script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@graph":nodes})+'</script></head><body><main>Visible</main></body></html>';
test("production home identity requires one real WebSite graph, not an empty preview",()=>{
 const n={"@type":"WebSite",name:"TractorVS",url:root};
 assert.deepEqual(inspectEditorialSearchGraph(doc([n]),root,new Set([root])),[]);
 for(const data of [doc([]),doc([n,n]),doc([{...n,url:"https://other.example/"}])])assert.ok(inspectEditorialSearchGraph(data,root,new Set([root])).length);
});
test("source safety schema requires article breadcrumb, exact source and content revision date",()=>{
 const url=root+"guides/pto-and-power-take-off/",crumb={"@type":"BreadcrumbList",itemListElement:[{item:root+"articles/"}]},a={"@type":"TechArticle",citation:["https://www.hse.gov.uk/agriculture/topics/machinery/safe-use-1.htm"],dateModified:"2026-12-01"};
 assert.deepEqual(inspectEditorialSearchGraph(doc([crumb,a]),url,new Set([url])),[]);
 assert.ok(inspectEditorialSearchGraph(doc([crumb,{...a,dateModified:"2026-11-27"}]),url,new Set([url])).includes("editorial-safety-citation-date"));
 assert.ok(inspectEditorialSearchGraph(doc([a]),url,new Set([url])).includes("editorial-BreadcrumbList-count"));
});
test("article hub requires six real articles and the bilingual pilot only in its own locale",()=>{
 const p=["guides/choosing-a-tractor/","guides/tractor-technical-terms/","guides/tractor-engine-power-and-torque/","guides/tractor-hydraulic-lift-explained/","guides/pto-and-power-take-off/","reviews/basak-2075-bk/","compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/"];
 for(const lang of ["en","tr","de"]){
  const local=root+(lang==="en"?"":lang+"/"),bi=lang==="en"||lang==="tr";
  const expected=p.slice(0,bi?7:6).map((v,i)=>(bi||i===0||i===5?local:root)+v);
  const url=local+"articles/",c={"@type":"CollectionPage",url},l={"@type":"ItemList",numberOfItems:expected.length,itemListElement:expected.map(url=>({url}))};
  assert.deepEqual(inspectEditorialSearchGraph(doc([c,l]),url,new Set(expected)),[]);
  assert.ok(inspectEditorialSearchGraph(doc([c,l]),url,new Set(expected.slice(0,-1))).includes("editorial-itemlist-identity"));
  assert.ok(inspectEditorialSearchGraph(doc([c,{...l,itemListElement:[...l.itemListElement.slice(0,-1),l.itemListElement[0]]}]),url,new Set(expected)).includes("editorial-itemlist-identity"));
 }
});
