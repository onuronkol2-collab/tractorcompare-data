import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {VST_LOCALES,VST_MODELS,proveVstBatchLivePages,vstModelPageUrl} from "../scripts/tractorvs-vst-batch-live-proof.mjs";
import {catalogModelSlug} from "../src/lib/catalog-route-slug.mjs";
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
    "vst-929-fentm-ex-89a944b0","vst-929-fentm-ex-cc5c18b2",
    "vst-929-fentm-vx-65732d20","vst-929-fentm-vx-11497977",
    "vst-932-di-1dd2b867","vst-932-di-c5c3e58d",
    "vst-939-di-651a8b32","vst-939-di-8f7851c3",
    "vst-mt-180-fentm-669955ec","vst-mt-180-fentm-15d6246c",
    "vst-mt-180-hs-fentm-479a9d5a","vst-mt-180-hs-fentm-a9a6f1ad",
    "vst-mt-224-1d-fentm-2fe886ac","vst-mt-224-1d-fentm-82f64f31",
    "vst-mt-225-1d-fentm-c6fcbc8e","vst-mt-225-1d-fentm-5597687f"
  ]);
  assert.equal(VST_LOCALES.length,10);
  assert.equal(VST_MODELS.length*VST_LOCALES.length,160);
  assert.deepEqual(VST_MODELS.map(model=>model.slug),manifest.models.map(item=>item.model.slug),"Live proof must use static catalogue routes, not SEO metadata aliases.");
  for (const [index, item] of manifest.models.entries()) {
    const expected = catalogModelSlug(item.model.brand,item.model.model,item.model.tractorId);
    assert.equal(VST_MODELS[index].tractorId,item.model.tractorId);
    assert.equal(VST_MODELS[index].slug,expected);
    assert.notEqual(VST_MODELS[index].slug,item.model.pageSlug);
    assert.equal(VST_MODELS[index].name,item.model.model);
    assert.equal(VST_MODELS[index].drive,item.model.variant.match(/^(2WD|4WD)\b/)[1]);
  }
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
