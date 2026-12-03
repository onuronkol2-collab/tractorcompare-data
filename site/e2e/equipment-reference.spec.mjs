import {test,expect} from "@playwright/test";
import {partitionTenLocales,TEN_LOCALES} from "./support/locale-test-cohorts.mjs";
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.addInitScript(()=>{try{localStorage.setItem("tractorvs_analytics_choice_v3","rejected")}catch{};Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("offline clipboard")}}})});
});
test("public worked examples use existing calculator and share fixed localized link",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#equipment-reference");
 const root=page.locator("#equipment-reference"),form=page.locator('form[data-decision="equipment"]');
 const select=page.locator("[data-equipment-model]");await expect(select).toBeEnabled();if(await select.locator("option").count()>1)await select.selectOption({index:1});
 await root.locator('[data-equipment-example="equipment-example-short"]').click();
 await expect(select).toHaveValue("");
 await expect(form.locator("[name=ptoAvailable]")).toHaveValue("40");
 await expect(form.locator("[data-equipment-margin=pto]")).toContainText("-10");
 await root.locator('[data-equipment-link="equipment-example-short"]').click();
 await expect(root.locator("[data-equipment-link-value]")).toHaveValue(/\/tr\/guides\/farm-cost-calculator\/#equipment-example-short$/);
 await root.locator("[data-equipment-report]").click();
 const report=root.locator("[data-equipment-report-value]");
 await expect(report).toHaveValue(/40 \/ 50/);
 await form.locator("[name=ptoAvailable]").fill("45");
 await expect(report).toHaveValue("");
 await expect(root.locator("[data-equipment-report-wrap]")).toBeHidden();
 await root.locator('[data-equipment-example="equipment-example-missing"]').click();
 await expect(form.locator("[name=flowAvailable]")).toHaveValue("");
 await expect(form.locator("[data-equipment-result]")).toHaveText(await form.locator("[data-equipment-result]").getAttribute("data-unknown"));
});
for(const cohort of partitionTenLocales(TEN_LOCALES)) test("all ten locales expose server-rendered examples and same-language public anchors: "+cohort.join(","),async({page})=>{
 test.setTimeout(120000);
 for(const lang of cohort){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/guides/farm-cost-calculator/#equipment-example-met");
  await expect(page.locator("#equipment-example-met")).toBeVisible();
  await expect(page.locator("#equipment-example-short table tbody tr")).toHaveCount(3);
  await expect(page.locator('a[href="#equipment-reference"]').first()).toBeVisible();
  await expect(page.locator("[data-equipment-reference]")).toHaveAttribute("data-path",prefix+"/guides/farm-cost-calculator/");
 }
});
