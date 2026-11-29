import test from "node:test";
import assert from "node:assert/strict";
import {VST_LOCALES,VST_MODELS,proveVstBatchLivePages,vstModelPageUrl} from "../scripts/tractorvs-vst-batch-live-proof.mjs";

function responseFor(model,locale,url,omitToken=null){
  const tokens=model.tokens.filter(token=>token!==omitToken);
  const html="<html lang=\""+(locale==="zh"?"zh-Hans":locale==="pt-br"?"pt-BR":locale)+"\"><head><link rel=\"canonical\" href=\""+url+"\"><meta name=\"robots\" content=\"index,follow\"></head><body><h1>VST "+model.name+"</h1><p>"+model.drive+" "+tokens.join(" ")+"</p></body></html>";
  return {status:200,headers:{get(name){return name.toLowerCase()==="content-type"?"text/html; charset=utf-8":null;}},async text(){return html;}};
}

test("VST production proof covers 16 exact variants in all ten locales",()=>{
  assert.equal(VST_MODELS.length,16);
  assert.equal(new Set(VST_MODELS.map(model=>model.slug)).size,16);
  assert.equal(VST_LOCALES.length,10);
  assert.equal(VST_MODELS.length*VST_LOCALES.length,160);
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
    const html="<html lang=\"tr\"><head><link rel=\"canonical\" href=\""+url+"\"><meta name=\"robots\" content=\"noindex\"></head><body><h1>"+model.name+"</h1><script>const specs=\""+hidden+"\";</script ><style>.hidden{content:\""+hidden+"\"}</style ><p>"+model.drive+"</p></body></html>";
    return {status:200,headers:{get(name){return name.toLowerCase()==="content-type"?"text/html; charset=utf-8":null;}},async text(){return html;}};
  }});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(error=>error.includes(target.slug)&&error.includes("noindex present")));
  assert.ok(result.errors.some(error=>error.includes(target.slug)&&error.includes("technical value missing")));
});
