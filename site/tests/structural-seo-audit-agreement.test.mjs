import test from "node:test";
import assert from "node:assert/strict";
import {scanHeadTags,inspectMetaDescription} from "../scripts/verify-sitewide-meta-descriptions.mjs";
import {inspectSeoTitle} from "../scripts/verify-sitewide-seo-titles.mjs";
import {inspectSocialMetadata} from "../scripts/verify-sitewide-social-metadata.mjs";
import {verifyModelDiscoveryMarkup,PUBLIC_LOCALE_TAGS} from "../scripts/verify-published-site-inventory.mjs";
const origin="https://tractorvs.com",path="/tractors/example/",url=origin+path;
const canonical='<link rel="canonical" href="'+url+'">';
const desc='<meta name="description" content="Exact documented model">';
const robots='<meta name="robots" content="index,follow">';
const alternates=Object.entries(PUBLIC_LOCALE_TAGS).map(([l,tag])=>'<link rel="alternate" hreflang="'+tag+'" href="'+origin+(l==="en"?"":"/"+l)+path+'">').join("")+'<link rel="alternate" hreflang="x-default" href="'+url+'">';
const social=Object.entries({"og:title":"Model A","og:type":"website","og:description":"Exact documented model","og:url":url,"og:image":origin+"/images/tractor.jpg","twitter:card":"summary_large_image","twitter:image":origin+"/images/tractor.jpg","og:image:alt":"Model A tractor","twitter:image:alt":"Model A tractor"}).map(([key,value])=>'<meta property="'+key+'" content="'+value+'">').join("");
const head="<title>Model A specifications</title>"+canonical+robots+desc+alternates+social;
const html=(h=head,body="<main><h1>Model A</h1></main>")=>"<html><head>"+h+"</head><body>"+body+"</body></html>";
const file="tractors/example/index.html",options={slug:"example",locale:"en",catalogLinks:new Set([path])};
test("standalone and shared SEO audits agree on real metadata when a complete fake head precedes it",()=>{
 const real=html(),forged=real.replace("<head>","<!--<head><title>Fake</title>"+canonical+desc+"</head>--><head>");
 for(const source of [real,forged]){
  const parsed=scanHeadTags(source,{document:true});
  for(const inspect of [inspectMetaDescription,inspectSeoTitle,inspectSocialMetadata]){
   assert.deepEqual(inspect(source,file,parsed),inspect(source,file));
   assert.deepEqual(inspect(source,file).errors,[]);
  }
  assert.equal(verifyModelDiscoveryMarkup({...options,html:source}),true);
 }
});
test("body noindex blocks published inventory and excludes metadata from indexable-only checks",()=>{
 for(const tag of ['<meta name="googlebot" content="none">','<meta name="robots" content="noindex">']){
  const source=html(head,"<main><h1>Model A</h1>"+tag+"</main>");
  assert.equal(inspectMetaDescription(source,file),null);
  assert.equal(inspectSocialMetadata(source,file),null);
  assert.throws(()=>verifyModelDiscoveryMarkup({...options,html:source}),/has noindex/);
 }
});
test("comment or template cannot supply title, model heading, description or explicit indexability",()=>{
 const fakeTitle=html(head.replace("<title>Model A specifications</title>","<!--<title>Model A specifications</title>-->"),"<main><svg><title>Model A specifications</title></svg><h1>Model A</h1></main>");
 assert.ok(inspectSeoTitle(fakeTitle,file).errors.includes("missing-or-duplicate-title"));
 const fakeHeading=html(head,"<!--<h1>Model A</h1>--><template><h1>Model A</h1></template><main><h1>Model B</h1></main>");
 assert.ok(inspectSeoTitle(fakeHeading,file).errors.includes("model-identity-absent-from-title"));
 assert.ok(inspectMetaDescription(html(head.replace(desc,"<template>"+desc+"</template>")),file).errors.includes("missing-or-duplicate-description"));
 assert.throws(()=>verifyModelDiscoveryMarkup({...options,html:html(head.replace(robots,"<!--"+robots+"-->"))}),/not explicitly indexable/);
});
test("real catalogue anchor extraction is not satisfied by comments, scripts, or inert templates",()=>{
 // The scanner returns original opening tags, not complete elements.
 const opening='<a class="tractor-card-main" href="'+path+'">';
 const anchor=opening+"Model A</a>";
 const inert="<!--"+anchor+"--><template>"+anchor+"</template><script>const markup='"+anchor+"';</script>";
 const source=body=>"<html><body>"+body+"</body></html>";
 assert.deepEqual(scanHeadTags(source(inert),{document:true,includeAnchors:true}).anchors,[]);
 assert.deepEqual(scanHeadTags(source(inert+anchor),{document:true,includeAnchors:true}).anchors,[opening]);
 assert.deepEqual(scanHeadTags(source(inert+anchor+anchor),{document:true,includeAnchors:true}).anchors,[opening,opening]);
});
