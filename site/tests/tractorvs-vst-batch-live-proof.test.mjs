import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {VST_LOCALES,VST_MODELS,proveVstBatchLivePages,vstModelPageUrl} from "../scripts/tractorvs-vst-batch-live-proof.mjs";
const manifest=JSON.parse(readFileSync(new URL("../docs/evidence-quality/vst-16-models-automated-review-20261129.json",import.meta.url),"utf8"));

function responseFor(model,locale,url,omitToken=null){
  const tokens=model.tokens.filter(token=>token!==omitToken);
  const html="<html lang=\""+(locale==="zh"?"zh-Hans":locale==="pt-br"?"pt-BR":locale)+"\"><head><link rel=\"canonical\" href=\""+url+"\"><meta name=\"robots\" content=\"index,follow\"></head><body><h1>VST "+model.name+"</h1><p>"+model.drive+" "+tokens.join(" ")+"</p></body></html>";
  return {status:200,headers:{get(name){return name.toLowerCase()==="content-type"?"text/html; charset=utf-8":null;}},async text(){return html;}};
}

test("VST production proof covers 16 exact variants in all ten locales",()=>{
  assert.equal(VST_MODELS.length,16);
  assert.equal(new Set(VST_MODELS.map(model=>model.slug)).size,16);
  assert.deepEqual(VST_MODELS.map(model=>model.slug),[
    "vst-929-fentm-ex-2wd-technical-specification-india-89a944b0ee174806a71992d77377be1e","vst-929-fentm-ex-4wd-technical-specification-india-cc5c18b258d04ffcb952553d7fce8570",
    "vst-929-fentm-vx-2wd-technical-specification-india-65732d20e99b4990a88afc743dd409e1","vst-929-fentm-vx-4wd-technical-specification-india-11497977814f4a68911fc6a69d26f306",
    "vst-932-di-2wd-power-series-technical-specification-india-1dd2b867cd6248ef8a1ae597b130d8e7","vst-932-di-4wd-power-series-technical-specification-india-c5c3e58d5f364631a61ec8c3a0307703",
    "vst-939-di-2wd-power-series-technical-specification-india-651a8b32fb4b424385f3728734dc4883","vst-939-di-4wd-power-series-technical-specification-india-8f7851c3ff694b5b8619904b413fa879",
    "vst-mt-180-fentm-2wd-technical-specification-india-669955ec063c4e72a53a8ae4f1407d19","vst-mt-180-fentm-4wd-technical-specification-india-15d6246c482144c18dc67b7defd543d6",
    "vst-mt-180-hs-fentm-2wd-technical-specification-india-479a9d5a471f45c297578df64fd1301e","vst-mt-180-hs-fentm-4wd-technical-specification-india-a9a6f1ad6c7f41bf89b89386dc3988f1",
    "vst-mt-224-1d-fentm-2wd-technical-specification-india-2fe886aca36a427fa3aca4cfc3fe2c3b","vst-mt-224-1d-fentm-4wd-technical-specification-india-82f64f3124564e609a38d8fcd7b6022a",
    "vst-mt-225-1d-fentm-2wd-technical-specification-india-c6fcbc8eb34f4e658d4fcbcec5d7e112","vst-mt-225-1d-fentm-4wd-technical-specification-india-5597687ff2ca4d788d404c8bdd62283f"
  ]);
  assert.equal(VST_LOCALES.length,10);
  assert.equal(VST_MODELS.length*VST_LOCALES.length,160);
  assert.deepEqual(VST_MODELS.map(model=>model.slug),manifest.models.map(item=>item.model.pageSlug),"Live proof must use the exact Supabase tc_tractor_seo slugs, not shortened IDs.");
  assert.equal(vstModelPageUrl("en",VST_MODELS[0].slug),"https://tractorvs.com/tractors/"+VST_MODELS[0].slug+"/");
  assert.equal(vstModelPageUrl("tr",VST_MODELS[0].slug),"https://tractorvs.com/tr/tractors/"+VST_MODELS[0].slug+"/");
});

test("all 160 production-page checks pass with exact canonical, language, identity and spec values",async()=>{
  let calls=0;
  const result=await proveVstBatchLivePages({fetchFn:async url=>{
    calls++;
    const parsed=new URL(url),parts=parsed.pathname.split("/").filter(Boolean);
    const locale=VST_LOCALES.includes(parts[0])?parts[0]:"en";
    const slug=parts.at(-1);
    const model=VST_MODELS.find(item=>item.slug===slug);
    assert.ok(model,"unexpected slug "+slug);
    return responseFor(model,locale,url);
  }});
  assert.equal(calls,160);
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  assert.equal(result.checked_pages,160);
});

test("the production proof fails closed when one drivetrain-specific value is absent",async()=>{
  const target=VST_MODELS[4];
  const result=await proveVstBatchLivePages({fetchFn:async url=>{
    const parsed=new URL(url),parts=parsed.pathname.split("/").filter(Boolean);
    const locale=VST_LOCALES.includes(parts[0])?parts[0]:"en";
    const slug=parts.at(-1);
    const model=VST_MODELS.find(item=>item.slug===slug);
    const omit=slug===target.slug&&locale==="tr"?"22.3":null;
    return responseFor(model,locale,url,omit);
  }});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(error=>error.includes(target.slug)&&error.includes("22.3")));
});

test("the live proof rejects noindex and never counts technical values hidden in script/style blocks with spaced closing tags",async()=>{
  const target=VST_MODELS[0];
  const result=await proveVstBatchLivePages({fetchFn:async url=>{
    const parsed=new URL(url),parts=parsed.pathname.split("/").filter(Boolean);
    const locale=VST_LOCALES.includes(parts[0])?parts[0]:"en";
    const slug=parts.at(-1);
    const model=VST_MODELS.find(item=>item.slug===slug);
    if(slug!==target.slug||locale!=="tr")return responseFor(model,locale,url);
    const hidden=model.tokens.join(" ");
    const html="<html lang=\"tr\"><head><link rel=\"canonical\" href=\""+url+"\"><meta name=\"robots\" content=\"noindex\"></head><body><h1>"+model.name+"</h1><script>const specs=\""+hidden+"\";</script \t\n bar><style>.hidden{content:\""+hidden+"\"}</style \t\n bar><p>"+model.drive+"</p></body></html>";
    return {status:200,headers:{get(name){return name.toLowerCase()==="content-type"?"text/html; charset=utf-8":null;}},async text(){return html;}};
  }});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(error=>error.includes(target.slug)&&error.includes("noindex present")));
  assert.ok(result.errors.some(error=>error.includes(target.slug)&&error.includes("technical value missing")));
});
