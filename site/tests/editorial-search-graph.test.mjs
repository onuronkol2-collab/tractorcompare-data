import test from "node:test";
import assert from "node:assert/strict";
import {inspectEditorialSearchGraph} from "../scripts/editorial-search-graph.mjs";
const root="https://tractorvs.com/",doc=(nodes,main="Visible")=>'<html><head><script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@graph":nodes})+'</script></head><body><main>'+main+'</main></body></html>';
const anchors=urls=>urls.map(url=>'<a href="'+url+'">Source</a>').join("");
test("production home identity requires a linked publisher, website and page graph, not an empty preview",()=>{
 const org={"@type":"Organization","@id":root+"#organization",name:"TractorVS",url:root,logo:root+"images/tractorvs-organization-logo.svg"};
 const site={"@type":"WebSite","@id":root+"#website",name:"TractorVS",url:root,publisher:{"@id":org["@id"]}};
 const page={"@type":"WebPage","@id":root+"#webpage",url:root,inLanguage:"en",isPartOf:{"@id":site["@id"]},about:{"@id":org["@id"]}};
 assert.deepEqual(inspectEditorialSearchGraph(doc([org,site,page]),root,new Set([root])),[]);
 for(const nodes of [[],[site],[org,site,site,page],[{...org,url:"https://other.example/"},site,page],[org,{...site,publisher:{"@id":"wrong"}},page],[org,site,{...page,inLanguage:"tr"}]])assert.ok(inspectEditorialSearchGraph(doc(nodes),root,new Set([root])).length);
});
test("source safety schema requires article breadcrumb, exact source and content revision date",()=>{
 const url=root+"guides/pto-and-power-take-off/",crumb={"@type":"BreadcrumbList",itemListElement:[{item:root+"articles/"}]},a={"@type":"TechArticle",citation:["https://www.hse.gov.uk/agriculture/topics/machinery/safe-use-1.htm"],dateModified:"2026-12-01"};
 const main=anchors([root+"articles/",...a.citation]);
 assert.deepEqual(inspectEditorialSearchGraph(doc([crumb,a],main),url,new Set([url,root+"articles/"])),[]);
 assert.ok(inspectEditorialSearchGraph(doc([crumb,a],anchors([root+"articles/"])),url,new Set([url])).includes("editorial-citation-not-in-main"));
 assert.ok(inspectEditorialSearchGraph(doc([crumb,a],anchors([root+"articles/"])+"<!--"+anchors(a.citation)+"-->"),url,new Set([url])).includes("editorial-citation-not-in-main"));
 assert.ok(inspectEditorialSearchGraph(doc([crumb,{...a,dateModified:"2026-11-27"}]),url,new Set([url])).includes("editorial-safety-citation-date"));
 assert.ok(inspectEditorialSearchGraph(doc([a]),url,new Set([url])).includes("editorial-BreadcrumbList-count"));
});
test("article hub requires six real articles and the bilingual pilot only in its own locale",()=>{
 const p=["guides/choosing-a-tractor/","guides/tractor-technical-terms/","guides/tractor-engine-power-and-torque/","guides/tractor-hydraulic-lift-explained/","guides/pto-and-power-take-off/","reviews/basak-2075-bk/","compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/"];
 for(const lang of ["en","tr","de"]){
  const local=root+(lang==="en"?"":lang+"/"),bi=lang==="en"||lang==="tr";
  const expected=p.slice(0,bi?7:6).map((v,i)=>(bi||i===0||i===5?local:root)+v);
  const url=local+"articles/",c={"@type":"CollectionPage",url},l={"@type":"ItemList",numberOfItems:expected.length,itemListElement:expected.map(url=>({url}))};
  assert.deepEqual(inspectEditorialSearchGraph(doc([c,l],anchors(expected)),url,new Set(expected)),[]);
  assert.ok(inspectEditorialSearchGraph(doc([c,l],anchors(expected.slice(0,-1))),url,new Set(expected)).includes("editorial-itemlist-not-in-main"));
  assert.ok(inspectEditorialSearchGraph(doc([c,l],"<template>"+anchors(expected)+"</template>"),url,new Set(expected)).includes("editorial-itemlist-not-in-main"));
  assert.ok(inspectEditorialSearchGraph(doc([c,l]),url,new Set(expected.slice(0,-1))).includes("editorial-itemlist-identity"));
  assert.ok(inspectEditorialSearchGraph(doc([c,{...l,itemListElement:[...l.itemListElement.slice(0,-1),l.itemListElement[0]]}]),url,new Set(expected)).includes("editorial-itemlist-identity"));
 }
});
