import test from "node:test";
import assert from "node:assert/strict";
import {inspectModelSearchGraph,modelIdentityRegistry} from "../scripts/model-search-graph.mjs";
const origin="https://tractorvs.com",url=origin+"/tr/tractors/sample-model/";
const source="https://example.org/model?a=1&b=2",pageId=url+"#webpage",subjectId=url+"#tractor",crumbId=url+"#breadcrumbs";
const fixture=()=>({"@context":"https://schema.org","@graph":[
 {"@type":"WebPage","@id":pageId,url,name:"Sample",description:"Model facts",inLanguage:"tr",mainEntity:{"@id":subjectId},about:{"@id":subjectId},breadcrumb:{"@id":crumbId},citation:[source]},
 {"@type":"BreadcrumbList","@id":crumbId,itemListElement:[origin+"/tr/",origin+"/tr/tractors/",url].map((item,i)=>({"@type":"ListItem",position:i+1,name:"Page "+i,item}))},
 {"@type":"Thing","@id":subjectId,url,identifier:"model-1",name:"Sample",description:"Model facts",mainEntityOfPage:{"@id":pageId},subjectOf:[{"@type":"CreativeWork",url:source}]}
]});
const script=g=>'<script type="application/ld+json">'+JSON.stringify(g)+'</script>';
const link='<a href="https://example.org/model?a=1&amp;b=2">Evidence</a>';
const html=(g=fixture(),main=link)=>"<html><head>"+script(g)+"</head><body><main>"+main+"</main></body></html>";
const check=(g,main)=>inspectModelSearchGraph(html(g,main),url,"tr");
test("model graph uses exact same-language URL, linked identity, breadcrumbs and real source anchor",()=>{
 assert.deepEqual(check(fixture()).errors,[]);
 assert.equal(check(fixture()).identifier,"model-1");
 assert.equal(check(fixture()).sourceCount,1);
});
test("inert anchors and unrelated JSON-LD cannot serve as source evidence",()=>{
 for(const hidden of ["<!-- "+link+" -->","<template>"+link+"</template>","<script>"+JSON.stringify(link)+"</script>","<iframe>"+link+"</iframe>"])
  assert.ok(check(fixture(),hidden).errors.includes("model-source-not-in-main"));
 const fake="<html><head><!-- "+script(fixture())+" --></head><body><main>"+link+"</main></body></html>";
 assert.ok(inspectModelSearchGraph(fake,url,"tr").errors.includes("model-graph-webpage-count"));
});
test("wrong locale, breadcrumb, reference and citation mismatch fail",()=>{
 const g=fixture();g["@graph"][0].inLanguage="en";g["@graph"][0].mainEntity={"@id":"other"};g["@graph"][0].citation=["https://example.org/other"];
 g["@graph"][1].itemListElement[1].item=origin+"/tractors/";
 const e=check(g).errors;
 for(const code of ["model-webpage-identity","model-webpage-relations","model-breadcrumb-path","model-source-collection-mismatch","model-source-not-in-main"])assert.ok(e.includes(code),code);
});
test("nested unsupported commercial markup and duplicate graph identities are rejected",()=>{
 const g=fixture();g["@graph"][2].subjectOf[0].about={"@type":["Thing","https://schema.org/Product"]};
 g["@graph"].push({"@type":"ImageObject","@id":subjectId});
 const e=check(g).errors;
 assert.ok(e.includes("model-graph-commercial-type"));
 assert.ok(e.includes("model-graph-duplicate-id"));
});
test("model identifiers remain consistent across languages and cannot be reused on another slug",()=>{
 const registry=modelIdentityRegistry();
 assert.deepEqual(registry.observe({slug:"one",identifier:"a"}),[]);
 assert.deepEqual(registry.observe({slug:"one",identifier:"a"}),[]);
 assert.deepEqual(registry.observe({slug:"one",identifier:"b"}),["model-identifier-locale-mismatch"]);
 assert.deepEqual(registry.observe({slug:"two",identifier:"a"}),["model-identifier-shared-by-slugs"]);
});
