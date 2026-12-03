import test from "node:test";
import assert from "node:assert/strict";
import {modelIncidentTargets,probeModelIndexingIncident} from "../scripts/model-indexing-incident.mjs";
const origin="https://tractorvs.com",sha="a".repeat(40),slug="example-model-12345678";
const path="/tr/tractors/"+slug+"/",url=origin+path,catalog="/tr/tractors/";
const tags={en:"en",tr:"tr",zh:"zh-Hans",hi:"hi","pt-br":"pt-BR",fr:"fr",de:"de",ru:"ru",ja:"ja",es:"es"};
const modelUrl=lang=>origin+"/"+(lang==="en"?"":lang+"/")+"tractors/"+slug+"/";
const marker='<meta name="tractorvs-release-sha" content="'+sha+'">';
const alternates=Object.entries(tags).map(([lang,tag])=>'<link rel="alternate" hreflang="'+tag+'" href="'+modelUrl(lang)+'">').join("")+'<link rel="alternate" hreflang="x-default" href="'+modelUrl("en")+'">';
const html=(p,body="",head="",releaseMarker=marker)=>'<html><head>'+releaseMarker+'<meta name="robots" content="index,follow"><link rel="canonical" href="'+origin+p+'">'+head+'</head><body><main><h1>Example fixture</h1>'+body+'</main></body></html>';
const sitemapChildren=["sitemap-0.xml","forum-sitemap.xml","image-sitemap.xml"];
const index='<sitemapindex>'+sitemapChildren.map(x=>'<sitemap><loc>'+origin+'/'+x+'</loc></sitemap>').join("")+'</sitemapindex>';
const xml=urls=>'<urlset>'+urls.map(x=>'<url><loc>'+x+'</loc></url>').join("")+'</urlset>';
function mock({listed=true,modelBody=html(path,"",alternates),modelStatus=200,headers={},catalogueBody=html(catalog,'<a href="'+path+'">Model</a>'),robots="User-agent: *\nAllow: /",drift=false,lateDrift=false,challenge=false}={}){
 let roots=0,sitemapReads=0;const requests=[];
 const response=(body,type="text/html",status=200,extra={})=>new Response(body,{status,headers:{"content-type":type,...extra}});
 return {requests,fetchFn:async(address,opts)=>{
  requests.push({address,opts});assert.equal(opts.redirect,"manual");
  const p=new URL(address).pathname;
  if(p==="/")return response(html("/", "", "", ((drift&&roots++>0)||(lateDrift&&sitemapReads>=2))?marker.replace(sha,"b".repeat(40)):marker));
  if(p==="/robots.txt")return response(robots,"text/plain");
  if(p==="/sitemap-index.xml")return response(index,"application/xml");
  if(p==="/sitemap-0.xml"){sitemapReads++;return response(xml(listed?[url]:[origin+catalog]),"application/xml");}
  if(p===catalog)return response(catalogueBody);
  if(p===path)return response(modelBody,"text/html",challenge?403:modelStatus,challenge?{"cf-mitigated":"challenge"}:headers);
  throw Error("Unexpected request "+address);
 }};
}
test("only bounded clean exact first-party model identities may be requested",()=>{
 assert.equal(modelIncidentTargets([url])[0].locale,"tr");
 assert.equal(modelIncidentTargets([modelUrl("en")])[0].catalogPath,"/tractors/");
 for(const values of [[],[url,url],[url+"?q=x"],[url+"#a"],["https://example.org"+path],[origin+"/tr/tractors/"],[origin+"/api/visitor-country"],Array.from({length:31},(_,i)=>origin+"/tractors/model-"+i+"-12345678/")])
  assert.throws(()=>modelIncidentTargets(values));
});
test("exact model public evidence does not assert Google index status",async()=>{
 const m=mock(),result=await probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn});
 assert.equal(result.coherentPublicSnapshot,true);
 assert.equal(result.rows[0].conclusion,"sampled-public-checks-pass-index-status-unknown");
 assert.equal(result.rows[0].catalogueLinkObserved,true);
 assert.equal(result.rows[0].listedInHtmlSitemap,true);
 assert.equal(m.requests.filter(x=>x.address===origin+"/sitemap-0.xml").length,2);
 assert.ok(m.requests.every(x=>new URL(x.address).origin===origin));
});
test("actual noindex, robots and missing followed link remain explicit",async()=>{
 const m=mock({modelBody:html(path,"",alternates+'<meta name="googlebot" content="noindex">'),headers:{"x-robots-tag":"noindex"},catalogueBody:html(catalog,'<a href="'+path+'" rel="nofollow">Model</a>'),robots:"User-agent: Googlebot\nDisallow: /tr/tractors/"});
 const r=(await probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn})).rows[0];
 assert.ok(r.findings.includes("noindex"));
 assert.ok(r.findings.includes("robots-blocks-googlebot"));
 assert.ok(r.findings.includes("missing-followable-catalogue-anchor"));
 assert.equal(r.conclusion,"public-response-or-discovery-issue");
});
test("absent sitemap entry is not automatically an indexing defect or an invitation to publish",async()=>{
 const m=mock({listed:false}),r=(await probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn})).rows[0];
 assert.equal(r.listedInHtmlSitemap,false);
 assert.equal(r.conclusion,"outside-current-inventory-needs-publication-review");
});
test("redirects are not followed; missing page and missing marker cannot pass",async()=>{
 for(const status of [301,404,503]){
  const m=mock({modelStatus:status});
  const r=(await probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn})).rows[0];
  assert.ok(r.findings.includes("http-status:"+status));
 }
 const m=mock({modelBody:html(path,"",alternates,"")});
 const r=(await probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn})).rows[0];
 assert.ok(r.findings.includes("missing-release-marker"));
});
test("drift and challenge stop without retrying or reporting a coherent snapshot",async()=>{
 for(const opts of [{drift:true},{challenge:true}]){
  const m=mock(opts);
  await assert.rejects(probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn}));
  assert.equal(m.requests.filter(x=>x.address===url).length,1);
 }
});

test("late release drift during final unchanged sitemap read blocks a coherent snapshot",async()=>{
 const m=mock({lateDrift:true});
 await assert.rejects(probeModelIndexingIncident([url],{expectedRelease:sha,fetchFn:m.fetchFn}),/Production release marker changed/);
 assert.equal(m.requests.filter(x=>x.address===origin+"/sitemap-0.xml").length,2);
 assert.equal(m.requests.at(-1).address,origin+"/");
});
