import test from "node:test";
import assert from "node:assert/strict";
import {auditPilotHtml,BASE,SLUGS,PREFIXES} from "../scripts/verify-brand-discovery-pilot.mjs";

function fixture({slug="valtra",prefix="",n=12,badCanonical=false,
  extraLang=false,missingSource=false}={}){
  const path="/"+prefix+"brands/"+slug+"/";
  const prefixDetail="/"+prefix+"tractors/";
  return '<!doctype html><html lang="'+["en","tr","zh-Hans","hi","pt-BR","fr","de","ru","ja","es"][PREFIXES.indexOf(prefix)]+'"><head>'
    +'<meta name="robots" content="index,follow,max-image-preview:large">'
    +'<link rel="canonical" href="'+BASE+(badCanonical?"/wrong/":path)+'">'
    +["en","tr","zh-Hans","hi","pt-BR","fr","de","ru","ja","es"].map((tag,i)=>'<link rel="alternate" hreflang="'+tag+'" href="'+BASE+"/"+PREFIXES[i]+"brands/"+slug+'/">').join("")
    +'<link rel="alternate" hreflang="x-default" href="'+BASE+"/brands/"+slug+'/">'
    +(extraLang?'<link rel="alternate" hreflang="it" href="'+BASE+"/it/brands/"+slug+'/">':"")
    +'</head><body>'
    +Array.from({length:n},(_,i)=>'<article class="brand-model"><h3><a href="'
      +prefixDetail+slug+"-"+i+'/">Model</a></h3>'
      +(!missingSource?'<div class="brand-model-links"><a href="https://example.org/" target="_blank" rel="noopener noreferrer">Evidence</a></div>':"")
      +'</article>').join("")
    +'</body></html>';
}

test("all ten locale prefixes and established required brand pages",()=>{
 assert.deepEqual(SLUGS,["mccormick","valtra","tafe","sonalika","swaraj"]);
 assert.deepEqual(PREFIXES,["","tr/","zh/","hi/","pt-br/","fr/","de/","ru/","ja/","es/"]);
});
test("real, crawlable, canonical published models and source links pass",()=>{
 for(const prefix of PREFIXES){
  const r=auditPilotHtml(fixture({prefix}),{slug:"valtra",prefix});
  assert.equal(r.passed,true);
  assert.equal(r.models,12);
  assert.equal(r.externalSources,12);
 }
});
test("Astro-scoped HTML attributes do not hide real published model links",()=>{
 const html=fixture().replaceAll('<h3><a href=', '<h3 data-astro-cid="abc"><a data-astro-cid="abc" href=');
 const result=auditPilotHtml(html,{slug:"valtra",prefix:""});
 assert.equal(result.passed,true);
 assert.equal(result.modelLinks,12);
});
test("missing models, wrong origin and untranslated hreflang fail closed",()=>{
 for(const options of [{n:9},{badCanonical:true},{extraLang:true},{missingSource:true}]){
  const r=auditPilotHtml(fixture(options),{slug:"valtra",prefix:""});
  assert.equal(r.passed,false,JSON.stringify(options));
 }
});
test("duplicate or wrong-language model links are never accepted",()=>{
 const good=fixture();
 const duplicated=good.replace('href="/tractors/valtra-1/"','href="/tractors/valtra-0/"');
 assert.equal(auditPilotHtml(duplicated,{slug:"valtra",prefix:""}).passed,false);
 const wrongLocale=good.replace('href="/tractors/valtra-0/"','href="/tr/tractors/valtra-0/"');
 assert.equal(auditPilotHtml(wrongLocale,{slug:"valtra",prefix:""}).passed,false);
});

test("missing, duplicated and wrong-target hreflang fail closed",()=>{
 const good=fixture();
 const de='<link rel="alternate" hreflang="de" href="'+BASE+'/de/brands/valtra/">';
 for(const html of [good.replace(de,""),good.replace(de,de+de),good.replace(de,de.replace("/de/brands/","/fr/brands/"))])assert.equal(auditPilotHtml(html,{slug:"valtra",prefix:""}).passed,false);
});

test("wrong HTML language, second canonical, path traversal and noindex fail closed",()=>{
 const good=fixture();
 for(const html of [good.replace('lang="en"','lang="fr"'),good.replace('</head>','<link rel="canonical" href="'+BASE+'/brands/valtra/"></head>'),good.replace('/tractors/valtra-0/','/tractors/../valtra-0/'),good.replace('</head>','<meta name="googlebot" content="noindex"></head>')])assert.equal(auditPilotHtml(html,{slug:"valtra",prefix:""}).passed,false);
});
test("new collections require their configured source floor",()=>{
 const good=fixture({slug:"tafe"});
 const sparse=good.replace(/<div class="brand-model-links">[\s\S]*?<\/div>/g,(m,offset)=>offset>0?"":m);
 assert.equal(auditPilotHtml(sparse,{slug:"tafe",prefix:""}).passed,false);
});
