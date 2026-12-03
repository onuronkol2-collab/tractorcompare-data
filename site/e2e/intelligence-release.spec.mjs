import {test,expect} from "@playwright/test";
import {partitionTenLocales} from "./support/locale-test-cohorts.mjs";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
const path=lang=>(lang==="en"?"":"/"+lang)+"/guides/farm-cost-calculator/";
for(const cohort of partitionTenLocales(locales))test("ten locale investment tools render and calculate from private local inputs: "+cohort.join(","),async({page})=>{
 test.setTimeout(120000);
 for(const lang of cohort){
  await page.goto(path(lang));
  const form=page.locator("[data-investment]");
  await expect(form).toHaveCount(1);
  await expect(form).not.toHaveAttribute("disabled","");
  await expect(form.locator("input").first()).toBeEnabled();
  for(const [name,value] of Object.entries({area1:"200",litres1:"3",price:"50",investment:"200000",other:"20000"}))await form.locator('input[name="'+name+'"]').fill(value);
  const code=await page.locator("html").getAttribute("lang");
  const f=new Intl.NumberFormat(code,{maximumFractionDigits:2});
  await expect(form.locator('[data-result="annualLitres"]')).toHaveText(f.format(600));
  await expect(form.locator('[data-result="annualSavings"]')).toHaveText(f.format(50000));
  await expect(form.locator('[data-result="payback"]')).toHaveText(f.format(4));
  await expect(form.locator('[data-result="fiveYear"]')).toHaveText(f.format(50000));
  await form.locator('input[name="price"]').fill("-1");
  await expect(form.locator("[data-investment-error]")).toBeVisible();
  await expect(form.locator('[data-result="annualSavings"]')).toHaveText("—");
 }
});
test("investment controls are safely disabled without JavaScript",async({browser,baseURL})=>{
 const context=await browser.newContext({javaScriptEnabled:false});
 try{const page=await context.newPage();await page.goto(new URL(path("tr"),baseURL).href);const form=page.locator("[data-investment]");await expect(form).toHaveAttribute("disabled","");const inputs=form.locator("input");await expect(inputs).toHaveCount(7);for(const input of await inputs.all())await expect(input).toBeDisabled();await expect(form.locator('[data-result="annualSavings"]')).toHaveText("—");}finally{await context.close();}
});
