import {test,expect} from "@playwright/test";
test.beforeEach(async({page})=>{
 await page.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 await page.addInitScript(()=>{
  try{if(localStorage.getItem("tractorvs_analytics_choice_v3")===null)localStorage.setItem("tractorvs_analytics_choice_v3","rejected");}catch{}
  // Deliberately exercise manual fallback without real OS clipboard access.
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw new DOMException("Denied","NotAllowedError");}}});
 });
});
test("share field conditions without prices and restore without analytics",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/");
 await page.evaluate(()=>localStorage.setItem("tractorvs_analytics_choice_v3","accepted"));
 await page.reload();
 const form=page.locator('[data-extra-form="scenario"]');
 await form.locator('[name="unit"]').selectOption("decare");
 await form.locator('[name="area"]').fill("170");
 await form.locator('[name="price"]').fill("12345");
 await form.locator('[name="a-other"]').fill("9876");
 await page.locator("[data-field-share-create]").click();
 const link=page.locator("[data-field-share-link]");
 await expect(link).toBeVisible();
 const href=await link.inputValue(),url=new URL(href);
 expect(url.searchParams.get("field-share")).toBe("1");
 expect(href).not.toMatch(/price|other|12345|9876/);
 await page.goto(href);
 await expect(form.locator('[name="area"]')).toHaveValue("170");
 await expect(form.locator('[name="unit"]')).toHaveValue("decare");
 await expect(form.locator('[name="price"]')).toHaveValue("");
 await expect(form.locator('[name="a-other"]')).toHaveValue("0");
 await expect(page.locator("[data-field-share-status]")).not.toBeEmpty();
 await expect(page).toHaveURL(/#farm-scenarios$/);
 await expect(page.locator("script[data-tractorvs-ga4],script[data-tractorvs-clarity],script[data-tractorvs-cloudflare]")).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem("tractorvs_analytics_choice_v3"))).toBe("accepted");
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('[data-scenario-result="left-capacity"]')).toHaveText("—");
 await form.locator('[name="price"]').fill("2");
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('[data-scenario-result="left-capacity"]')).not.toHaveText("—");
 await page.reload();
 await expect(form.locator('[name="area"]')).toHaveValue("170");
 await expect(form.locator('[name="unit"]')).toHaveValue("decare");
 await expect(form.locator('[name="price"]')).toHaveValue("");
 await expect(page.locator('[data-scenario-result="left-capacity"]')).toHaveText("—");
 await expect(page.locator("script[data-tractorvs-ga4],script[data-tractorvs-clarity],script[data-tractorvs-cloudflare]")).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify(history.state))).not.toMatch(/price|other|12345|9876/);
});
test("invalid shared payload does not change inputs; ordinary path keeps consent controls",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/?field-share=1#field-scenario-v1=area=99999999");
 await expect(page.locator("[data-field-share-status]")).not.toBeEmpty();
 await expect(page.locator('[data-extra-form="scenario"] [name="area"]')).toHaveValue("10");
 await page.evaluate(()=>localStorage.setItem("tractorvs_analytics_choice_v3","accepted"));
 await page.goto("/tr/guides/farm-cost-calculator/");
 await expect(page.locator("script[data-tractorvs-ga4]")).toHaveCount(1);
});

test("new shared hash in a marked page resets the previously entered costs and results",async({page})=>{
 const path="/tr/guides/farm-cost-calculator/?field-share=1";
 const hash="#field-scenario-v1=area=12&unit=ha&dailyHours=8&a-width=3&a-speed=6&a-efficiency=75&a-fuel=8&b-width=4&b-speed=6&b-efficiency=75&b-fuel=10";
 await page.goto(path+hash);
 const form=page.locator('[data-extra-form="scenario"]');
 await expect(form.locator('[name="area"]')).toHaveValue("12");
 await form.locator('[name="price"]').fill("7");
 await form.locator('[name="a-other"]').fill("30");
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('[data-scenario-result="left-capacity"]')).not.toHaveText("—");
 await page.evaluate(hash=>{location.hash=hash;},hash.replace("area=12","area=25"));
 await expect(form.locator('[name="area"]')).toHaveValue("25");
 await expect(form.locator('[name="price"]')).toHaveValue("");
 await expect(form.locator('[name="a-other"]')).toHaveValue("0");
 await expect(page.locator('[data-scenario-result="left-capacity"]')).toHaveText("—");
});
test("editing a shared form clears the stale generated link",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/");
 await page.locator("[data-field-share-create]").click();
 await expect(page.locator("[data-field-share-link]")).toBeVisible();
 await page.locator('[data-extra-form="scenario"] [name="area"]').fill("40");
 await expect(page.locator("[data-field-share-link]")).toBeHidden();
 await expect(page.locator("[data-field-share-status]")).toBeEmpty();
});

test("all ten localized comparison pages link to the same-language scenario tool",async({page})=>{
 test.setTimeout(120000);
 const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
 for(const lang of locales){
  const prefix=lang==="en"?"":"/"+lang;
  const path=prefix+"/guides/farm-cost-calculator/";
  await page.goto(prefix+"/compare/");
  const entry=page.locator("[data-field-scenario-entry]");
  await expect(entry).toHaveCount(1);
  await expect(entry).toHaveAttribute("href",path+"#farm-scenarios");
  const label=(await entry.textContent()).trim();
  expect(label.length).toBeGreaterThan(3);
  await page.goto(path+"#farm-scenarios");
  await expect(page.locator("#farm-scenarios")).toBeVisible();
  await expect(page.locator("#farm-scenarios h2")).toHaveText(label.replace(/\s*↗\s*$/,""));
  await expect(page.locator("[data-field-share-create]")).toBeVisible();
  const route=new URL(page.url());
  expect(route.pathname).toBe(path);
 }
});
test("shared form link is not exposed without JavaScript; comparison link still works",async({browser,baseURL})=>{
 const context=await browser.newContext({javaScriptEnabled:false});
 try{
  const page=await context.newPage();
  await page.goto(new URL("/tr/compare/",baseURL).href);
  await expect(page.locator("[data-field-scenario-entry]")).toHaveAttribute("href","/tr/guides/farm-cost-calculator/#farm-scenarios");
  await page.goto(new URL("/tr/guides/farm-cost-calculator/#farm-scenarios",baseURL).href);
  await expect(page.locator("[data-field-share]")).toBeHidden();
  const controls=page.locator('[data-extra-form="scenario"] [data-extra-controls]');
  await expect(controls).toHaveAttribute("disabled","");
  const fields=controls.locator("input,select,button");
  await expect(fields).toHaveCount(15);
  for(const field of await fields.all())await expect(field).toBeDisabled();
 }finally{await context.close();}
});

test("native sharing passes only the prepared link; cancelling keeps manual copy",async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,"share",{configurable:true,value:async data=>{
   window.__fieldShareData=data;
   throw new DOMException("Cancelled","AbortError");
  }});
 });
 await page.goto("/tr/guides/farm-cost-calculator/");
 const form=page.locator('[data-extra-form="scenario"]');
 await form.locator('[name="price"]').fill("54321");
 await page.locator("[data-field-share-create]").click();
 const link=page.locator("[data-field-share-link]");
 const native=page.locator("[data-field-share-native]");
 await expect(native).toBeVisible();
 const href=await link.inputValue();
 await native.click();
 await expect.poll(()=>page.evaluate(()=>window.__fieldShareData)).toEqual({url:href});
 await expect(native).toBeEnabled();
 expect(href).not.toMatch(/54321|price|other/);
 await expect(link).toBeVisible();
 await form.locator('[name="area"]').fill("35");
 await expect(native).toBeHidden();
});
test("missing native share support does not block manual copy",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"share",{configurable:true,value:undefined}));
 await page.goto("/tr/guides/farm-cost-calculator/");
 await page.locator("[data-field-share-create]").click();
 await expect(page.locator("[data-field-share-link]")).toBeVisible();
 await expect(page.locator("[data-field-share-native]")).toBeHidden();
});

test("in-page navigation does not overwrite edited conditions",async({page})=>{
 const hash="#field-scenario-v1=area=12&unit=ha&dailyHours=8&a-width=3&a-speed=6&a-efficiency=75&a-fuel=8&b-width=4&b-speed=6&b-efficiency=75&b-fuel=10";
 await page.goto("/tr/guides/farm-cost-calculator/?field-share=1"+hash);
 const form=page.locator('[data-extra-form="scenario"]');
 await expect(form.locator('[name="area"]')).toHaveValue("12");
 await form.locator('[name="area"]').fill("22");
 await form.locator('[name="price"]').fill("3");
 await page.evaluate(()=>{location.hash="farm-service";});
 await expect(page).toHaveURL(/#farm-service$/);
 await page.evaluate(()=>{location.hash="farm-scenarios";});
 await expect(page).toHaveURL(/#farm-scenarios$/);
 await expect(form.locator('[name="area"]')).toHaveValue("22");
 await expect(form.locator('[name="price"]')).toHaveValue("3");
});
test("all ten locale share imports preserve numeric conditions and omit costs",async({page})=>{
 test.setTimeout(120000);
 const hash="#field-scenario-v1=area=25&unit=ha&dailyHours=8&a-width=3&a-speed=6&a-efficiency=75&a-fuel=8&b-width=4&b-speed=6&b-efficiency=75&b-fuel=10";
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const path=(lang==="en"?"":"/"+lang)+"/guides/farm-cost-calculator/";
  await page.goto(path+"?field-share=1"+hash);
  const form=page.locator('[data-extra-form="scenario"]');
  await expect(form.locator('[name="area"]')).toHaveValue("25");
  await expect(form.locator('[name="price"]')).toHaveValue("");
  await expect(page.locator("[data-field-share-status]")).not.toBeEmpty();
  await expect(page.locator("script[data-tractorvs-ga4],script[data-tractorvs-clarity],script[data-tractorvs-cloudflare]")).toHaveCount(0);
 }
});


test("duplicate share marker never imports physical conditions and remains unmeasured",async({page})=>{
 const hash="#field-scenario-v1=area=25&unit=ha&dailyHours=8&a-width=3&a-speed=6&a-efficiency=75&a-fuel=8&b-width=4&b-speed=6&b-efficiency=75&b-fuel=10";
 await page.goto("/tr/guides/farm-cost-calculator/?field-share=1&field-share=0"+hash);
 await page.evaluate(()=>localStorage.setItem("tractorvs_analytics_choice_v3","accepted"));
 await page.reload();
 const form=page.locator('[data-extra-form="scenario"]');
 await expect(form.locator('[name="area"]')).toHaveValue("10");
 await expect(page.locator("script[data-tractorvs-ga4],script[data-tractorvs-clarity],script[data-tractorvs-cloudflare]")).toHaveCount(0);
});
test("native sharing refuses a generated link after an eventless physical form edit",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"share",{configurable:true,value:async()=>{window.__staleShareCalled=true;}}));
 await page.goto("/tr/guides/farm-cost-calculator/");
 const form=page.locator('[data-extra-form="scenario"]'),link=page.locator("[data-field-share-link]"),native=page.locator("[data-field-share-native]");
 await page.locator("[data-field-share-create]").click();await expect(link).toBeVisible();await expect(native).toBeVisible();
 await form.locator('[name="area"]').evaluate(el=>el.value="30");
 await native.click();await expect(link).toBeHidden();
 expect(await page.evaluate(()=>window.__staleShareCalled||false)).toBe(false);
 await page.locator("[data-field-share-create]").click();await expect(link).toBeVisible();
 await form.evaluate(el=>el.reset());await expect(link).toBeHidden();
});


test("native sharing refuses a replaced origin even when the physical hash is unchanged",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"share",{configurable:true,value:async()=>{window.__wrongOriginShared=true;}}));
 await page.goto("/tr/guides/farm-cost-calculator/");
 const link=page.locator("[data-field-share-link]"),native=page.locator("[data-field-share-native]");
 await page.locator("[data-field-share-create]").click();await expect(link).toBeVisible();await expect(native).toBeVisible();
 await link.evaluate(el=>{const old=new URL(el.value);el.value="https://example.invalid"+old.pathname+old.search+old.hash;});
 await native.click();await expect(link).toBeHidden();
 expect(await page.evaluate(()=>window.__wrongOriginShared||false)).toBe(false);
});
