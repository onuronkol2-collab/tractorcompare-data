import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("four farm estimates render correct values and clear stale results",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-estimates");
 const cases=[["irrigation",{area:2,depth:10,efficiency:80},["250","200"]],["pricing",{hours:5,hourly:100,other:100,markup:20},["600","720","144"]],["energy",{power:50,hours:4,load:50},["100","25"]],["emissions",{litres:100,factor:2},["200","0,2"]]];
 for(const [kind,values,expected] of cases){
  const form=page.locator('form[data-estimate="'+kind+'"]');
  await expect(form.locator("fieldset")).toBeEnabled();
  for(const [name,v] of Object.entries(values))await form.locator('[name="'+name+'"]').fill(String(v));
  await form.locator("button[type=submit]").click();
  await expect(form.locator("[data-estimate-result]")).toHaveText(expected);
  await form.locator("input").first().fill("");
  await expect(form.locator("[data-estimate-result]").first()).toHaveText("—");
 }
});
test("manual price comparison validates dates and does not persist",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#price-observations");
 const root=page.locator("#price-observations"),form=root.locator("form");
 for(const [name,value] of Object.entries({item:"Synthetic wheat",market:"Synthetic market",currency:"TRY",unit:"kg",firstDate:"2026-01-01",lastDate:"2026-12-01",firstPrice:"10",lastPrice:"12"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator("button[type=submit]").click();
 await expect(root.locator("[data-price-difference]")).toHaveText("2");
 await expect(root.locator("[data-price-percent]")).toHaveText("20%");
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("Synthetic wheat");
 await form.locator("[name=lastDate]").fill("2025-01-01");
 await form.locator("button[type=submit]").click();
 await expect(root.locator("[data-price-status]")).not.toBeEmpty();
 await expect(root.locator("[data-price-percent]")).toHaveText("—");
});
test("ten locales render all estimate forms and price comparison",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/guides/farm-cost-calculator/");
  await Promise.all([
   expect(page.locator("#farm-estimates form")).toHaveCount(4),
   expect(page.locator("#price-observations form fieldset").first()).toBeEnabled()
  ]);
 }
});

test("calculation downloads retain inputs and scope, and edits invalidate old reports",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-estimates");
 const form=page.locator('form[data-estimate="irrigation"]');
 for(const [name,v] of Object.entries({area:2,depth:10,efficiency:80}))await form.locator('[name="'+name+'"]').fill(String(v));
 await form.locator("button[type=submit]").click();
 const pending=page.waitForEvent("download");await form.locator("[data-estimate-download]").click();
 const report=await readFile(await (await pending).path(),"utf8");expect(report).toContain("Brüt su (m³): 250");expect(report).toContain("Alan (ha): 2");
 await form.locator("[name=area]").fill("3");await expect(form.locator("[data-estimate-download]")).toBeDisabled();
});

test("manual price report retains references and invalidates edited snapshots",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#price-observations");
 const price=page.locator("#price-observations form");
 for(const [name,value] of Object.entries({item:"Synthetic wheat",market:"Synthetic market",currency:"TRY",unit:"kg",firstDate:"2026-01-01",lastDate:"2026-12-01",firstPrice:"10",lastPrice:"12",firstReference:"User source A",lastReference:"User source B"}))await price.locator('[name="'+name+'"]').fill(value);
 await price.locator("button[type=submit]").click();
 const pendingPrice=page.waitForEvent("download");await price.locator("[data-price-download]").click();
 const priceReport=await readFile(await (await pendingPrice).path(),"utf8");expect(priceReport).toContain("User source A");expect(priceReport).toContain("User source B");expect(priceReport).toContain("doğrulanmamıştır");expect(priceReport).toContain("20%");
 await price.locator("[name=firstReference]").fill("Changed");await expect(price.locator("[data-price-download]")).toBeDisabled();
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("User source");
});
