import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {languageRouteSuffix,translatedLanguageHref,isComposingNavigation} from "../src/lib/language-route-state.mjs";
const origin="https://tractorvs.com",a="19685234-ed06-406f-9573-2ae4d41ec748",b="e424cd0c-31bc-43d0-b5cb-b771f820ea0e";
for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
 const prefix=lang==="en"?"":"/"+lang;
 test(lang+" retains exact comparison and rejects auth state",()=>assert.equal(translatedLanguageHref(prefix+"/compare/",origin+"/tr/compare/?left="+a+"&right="+b+"&view=shared&access_token=sentinel#refresh_token=secret"),prefix+"/compare/?left="+a+"&right="+b+"&view=shared"));
}
const cases=[
 ["/de/tractors/","?q=LS&brand=LS&power=p51&year=recent&market=TR&sort=powerAsc&country=TR","","?q=LS&brand=LS&power=p51&year=recent&market=TR&sort=powerAsc&country=TR"],
 ["/tractors/","?q=LS&code=sentinel&email=private","","?q=LS"],
 ["/tractors/","?q=LS&q=KIOTI&power=p51","","?power=p51"],
 ["/tractors/","?power=200&year=2026&country=ZZ&sort=random&market=Europe","",""],
 ["/tractors/","?q=LS%00","",""],
 ["/tractors/","?q="+"a".repeat(101),"",""],
 ["/fr/tractors/model-x/","?q=LS&country=TR","",""],
 ["/compare/","?left=bad&right="+b,"","?right="+b],
 ["/compare/","?view=all","",""],
 ["/ja/forum/","?model="+a+"&category=maintenance&view=popular","","?model="+a+"&category=maintenance&view=popular"],
 ["/forum/","?tractor="+a,"#forum-compose","?tractor="+a+"#forum-compose"],
 ["/forum/","?category=unknown&view=unknown","",""],
 ["/forum/","?view=saved","","?view=saved"],
 ["/ja/guides/farm-cost-calculator/","","#farm-equipment--ls-tractor-j27-e424cd0c","#farm-equipment--ls-tractor-j27-e424cd0c"],
 ["/guides/farm-cost-calculator/","","#farm-cost-form","#farm-cost-form"],
 ["/guides/farm-cost-calculator/","","#farm-equipment--x%2f",""],
 ["/zh/","?utm_source=example","#data","#data"],
 ["/","","#access_token=sentinel&refresh_token=secret",""],
 ["/compare/","","#random",""],
 ["//evil.invalid/","?q=LS","#main",""]
];
for(const [p,s,h,e] of cases)test(p+" "+s.slice(0,30)+" "+h,()=>assert.equal(languageRouteSuffix(p,s,h),e));
test("external, different page, unsupported protocol and credentials rejected",()=>{
 for(const path of ["https://example.invalid/compare/","/de/forum/","javascript:alert(1)","https://name@tractorvs.com/compare/"])assert.equal(translatedLanguageHref(path,origin+"/compare/"),null);
});
test("IME keys are not navigation commands",()=>{assert.equal(isComposingNavigation({isComposing:true,key:"Escape"}),true);assert.equal(isComposingNavigation({keyCode:229}),true);assert.equal(isComposingNavigation({key:"Escape"}),false);});
test("both SSR and client navigation use the shared policy; preserve canonical metadata",()=>{
 const layout=readFileSync(new URL("../src/layouts/SiteLayout.astro",import.meta.url),"utf8");
 assert.match(layout,/languageRouteSuffix\(Astro\.url\.pathname,Astro\.url\.search\)/);
 assert.match(layout,/translatedLanguageHref\(link\.href,current\)/);
 assert.match(layout,/hashchange",syncLanguageLinks/);
 assert.doesNotMatch(layout,/destination\.search = window\.location\.search/);
 assert.match(layout,/new URL\(Astro\.url\.pathname, Astro\.site!\)/);
});

test("language switching retains the published farm-tool jump targets including #913 purchase review",()=>{
 const source=readFileSync(new URL("../src/components/FarmCost.astro",import.meta.url),"utf8");
 const jumpNav=source.match(/<nav class="farm-tool-jump"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(jumpNav);
 const anchors=[...jumpNav.matchAll(/href="(#[a-z-]+)"/g)].map(m=>m[1]);
 assert.ok(anchors.length>=14);
 const workbench=readFileSync(new URL("../src/components/DecisionWorkbench.astro",import.meta.url),"utf8");
 assert.match(workbench,/id="purchase-review"/);
 for(const anchor of [...anchors,"#purchase-review","#field-capacity-reference","#equipment-reference"]){
  assert.equal(translatedLanguageHref("/ja/guides/farm-cost-calculator/",origin+"/tr/guides/farm-cost-calculator/?code=sentinel"+anchor),"/ja/guides/farm-cost-calculator/"+anchor,anchor);
  assert.equal(languageRouteSuffix("/forum/","",anchor),"");
 }
 const advisor=readFileSync(new URL("../src/components/FarmAdvisor.astro",import.meta.url),"utf8");
 for(const anchor of ["#farm-advisor-form","#advisor-land-title","#advisor-equipment-title","#advisor-more-title"]){
  assert.ok(advisor.includes('id="'+anchor.slice(1)+'"'));
  assert.equal(translatedLanguageHref("/fr/farm-advisor/",origin+"/tr/farm-advisor/"+anchor),"/fr/farm-advisor/"+anchor);
  assert.equal(languageRouteSuffix("/guides/farm-cost-calculator/","",anchor),"");
 }
 for(const hash of ["#access_token=sentinel","#field-scenario-v1=area=10","#advisor-results","#purchase-review?cost=123","#purchase-review%2F"]){
  assert.equal(languageRouteSuffix("/guides/farm-cost-calculator/","",hash),"");
  assert.equal(languageRouteSuffix("/farm-advisor/","",hash),"");
 }
});

test("public article, model and private-workspace section targets survive locale navigation without transferring record values",()=>{
 const targets={"/articles/":["#knowledge-path","#learning-path","#catalog-atlas","#atlas-market","#atlas-year","#atlas-engine","#model-citation-heading","#technical-source-network","#service-notes","#test-references","#farm-request"],"/field-lab/":["#field-log","#machinery","#farm-planner","#farm-overview","#farm-calendar","#farm-accounts","#farm-backup"],"/tractors/sample-model/":["#model-answers-heading","#model-source-index-title","#model-forum-heading"]};
 for(const [path,hashes] of Object.entries(targets))for(const hash of hashes){
  assert.equal(translatedLanguageHref("/ja"+path,origin+"/tr"+path+"?private=secret&access_token=sentinel"+hash),"/ja"+path+hash);
  assert.equal(languageRouteSuffix("/compare/","",hash),"");
 }
 for(const path of Object.keys(targets))for(const hash of ["#field-scenario-v1=area=10","#farm-log--private-id","#access_token=secret","#farm-accounts?record=secret","#knowledge-path%2F","#model-answers-heading?value=secret"])assert.equal(languageRouteSuffix(path,"?private=secret",hash),"");
 assert.equal(translatedLanguageHref("/ja/tractors/other-model/",origin+"/tr/tractors/sample-model/#model-source-index-title"),null);
});

test("active calculator, passport and parts anchors preserve only public section targets",()=>{
 const targets={"/guides/farm-cost-calculator/":["#estimate-irrigation","#estimate-pricing","#estimate-energy","#estimate-emissions"],"/field-lab/":["#passport"],"/guides/tractor-technical-terms/":["#traktor-parcalari"]};
 for(const [path,anchors] of Object.entries(targets))for(const hash of anchors){
  assert.equal(translatedLanguageHref(path,origin+"/tr"+path+"?access_token=sentinel&private=value"+hash),path+hash);
  assert.equal(languageRouteSuffix("/forum/","",hash),"");
  assert.equal(languageRouteSuffix(path,"",hash+"?private=sentinel"),"");
 }
});

test("buying journey and quote comparison stay at the same section across all ten locales without quote values",()=>{
 const targets=[["/guides/choosing-a-tractor/","#guide-buyer-journey"],["/guides/farm-cost-calculator/","#purchase-quote-comparison"]];
 for(const [path,anchor] of targets){
  for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
   const prefix=lang==="en"?"":"/"+lang;
   assert.equal(translatedLanguageHref(prefix+path,origin+"/tr"+path+"?budget=999&reserve=111&context=private"+anchor),prefix+path+anchor);
  }
  for(const hash of [anchor+"?budget=999",anchor+"%2F",anchor+"=private"])assert.equal(languageRouteSuffix(path,"",hash),"");
  assert.equal(languageRouteSuffix("/forum/","",anchor),"");
 }
});

test("new public section targets preserve locale navigation but never local record identifiers",()=>{
 for(const [path,hash] of [["/articles/","#atlas-brands"],["/field-lab/","#machine-context"]]){
  for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){const prefix=lang==="en"?"":"/"+lang;assert.equal(translatedLanguageHref(prefix+path,origin+"/tr"+path+"?machine=private&hours=60"+hash),prefix+path+hash)}
  assert.equal(languageRouteSuffix(path,"",hash+"--private-id"),"");assert.equal(languageRouteSuffix("/forum/","",hash),"");
 }
});
