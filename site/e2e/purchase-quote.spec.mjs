import {test,expect} from "@playwright/test";
import {partitionTenLocales} from "./support/locale-test-cohorts.mjs";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>{try{localStorage.setItem("tractorvs_analytics_choice_v3","rejected")}catch{}});
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("written offers compare actual values, show dates, download and invalidate stale results",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#purchase-quote-comparison");
 const root=page.locator("#purchase-quote-comparison"),form=root.locator("form"),result=root.locator("[data-quote-results]");
 await expect(form.locator("[data-quote-controls]")).toBeEnabled();
 for(const [name,value] of Object.entries({context:"QA equivalent models",currency:"TRY","a-date":"2026-12-01","a-expiry":"2026-12-10","a-price":"100000.10","a-charges":"10000.20","a-credit":"20000.30","b-date":"2026-12-02","b-price":"105000","b-charges":"5000","b-credit":"15000"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();await expect(result).toBeHidden();
 await form.locator("[name=sameScope]").check();await form.locator('button[type="submit"]').click();
 await expect(result.locator('[data-quote-result="net:a"]')).toHaveText("90.000,00 TRY");
 await expect(result.locator('[data-quote-result="net:b"]')).toHaveText("95.000,00 TRY");
 await expect(result.locator('[data-quote-result="net:difference"]')).toHaveText("5.000,00 TRY");
 await expect(result.locator('[data-quote-date="expiry:a"]')).toHaveText("2026-12-10");
 const pending=page.waitForEvent("download");await root.locator("[data-quote-download]").click();const report=await readFile(await (await pending).path(),"utf8");
 expect(report).toContain("QA equivalent models");expect(report).toContain("90.000,00 TRY");
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("QA equivalent models");
 await form.locator("[name=b-credit]").fill("16000");await expect(result).toBeHidden();await expect(root.locator("[data-quote-download]")).toBeDisabled();
 await form.locator('button[type="reset"]').click();await expect(form.locator("[name=context]")).toHaveValue("");await expect(form.locator("[name=sameScope]")).not.toBeChecked();
});
test("model review direct fragment preselects exact catalog entry and report contains unmarked checks",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-equipment");
 const select=page.locator("[data-equipment-model]"),root=page.locator("#purchase-review");
 await expect(select).toBeEnabled();
 const options=await select.locator("option").evaluateAll(nodes=>nodes.filter(n=>n.value).map(n=>({slug:n.value,name:n.textContent.trim()})));
 // Inert offline builds intentionally contain no published catalog. Verify
 // the real empty state; the populated path is mandatory in live research QA.
 if(!options.length){await expect(root.locator("[data-review-controls]")).toHaveAttribute("disabled","");await expect(root.locator("[data-review-check]").first()).toBeDisabled();await expect(root.locator("[data-review-report]")).toBeDisabled();await expect(root.locator("[data-review-questions]")).toBeHidden();return}
 await page.goto("/tr/guides/farm-cost-calculator/#farm-equipment--"+options[0].slug);
 await expect(select).toHaveValue(options[0].slug);
 await expect(root.locator("[data-review-model]")).toHaveText(options[0].name);
 await expect(root.locator('[data-review-question="identity"]')).toBeVisible();
 await root.locator("[data-review-check]").first().check();await expect(root.locator("[data-review-progress]")).toContainText("1/8");
 await expect(root.locator('[data-review-question="identity"]')).toBeHidden();await expect(root.locator('[data-review-question="mechanic"]')).toBeVisible();
 const pending=page.waitForEvent("download");await root.locator("[data-review-report]").click();const report=await readFile(await (await pending).path(),"utf8");
 expect(report).toContain(options[0].slug);expect(report).toContain("Kullanıcı işaretledi");expect(report).toContain("İşaretlenmedi");expect(report).toContain("Hâlâ netleştirilmesi gereken sorular");
 for(const item of await root.locator("[data-review-check]").all())await item.check();await expect(root.locator("[data-review-all-marked]")).toBeVisible();
 if(options.length>1){
  await page.goto("/tr/guides/farm-cost-calculator/#farm-equipment--"+options[1].slug);
  await expect(select).toHaveValue(options[1].slug);await expect(root.locator("[data-review-progress]")).toContainText("0/8");await expect(root.locator("[data-review-report-preview]")).toBeHidden();
 }
});
for(const cohort of partitionTenLocales(["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]))test("all ten selection guides link their actual buying journey and quote tool: "+cohort.join(","),async({page})=>{
 test.setTimeout(120000);
 for(const lang of cohort){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/guides/choosing-a-tractor/#guide-buyer-journey");
  await expect(page.locator('section[aria-labelledby="guide-buyer-journey"] ol a')).toHaveCount(6);
  const href=prefix+"/guides/farm-cost-calculator/#purchase-quote-comparison";
  await expect(page.locator('section[aria-labelledby="guide-buyer-journey"] a[href="'+href+'"]')).toHaveCount(1);
  await page.goto(href);
  await expect(page.locator("#purchase-quote-comparison [data-quote-controls]")).toBeEnabled();
 }
});

test("cash reserve and entered date checks remain optional and use the same written quotes",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#purchase-quote-comparison");
 const root=page.locator("#purchase-quote-comparison"),form=root.locator("form"),result=root.locator("[data-quote-results]");
 await expect(form.locator("[data-quote-controls]")).toBeEnabled();
 for(const [name,value] of Object.entries({context:"QA cash budget",currency:"TRY","a-date":"2026-12-01","a-expiry":"2026-12-10","a-price":"90000","a-charges":"0","a-credit":"0","b-date":"2026-12-02","b-price":"95000","b-charges":"0","b-credit":"0",budget:"100000",reserve:"7000",checkDate:"2026-12-11"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator("[name=sameScope]").check();await form.locator('button[type="submit"]').click();
 await expect(result.locator("[data-quote-cash-available]")).toHaveText("93.000,00 TRY");
 await expect(result.locator('[data-quote-cash-margin="a"]')).toHaveText("3.000,00 TRY");
 await expect(result.locator('[data-quote-cash-margin="b"]')).toHaveText("-2.000,00 TRY");
 await expect(result.locator('[data-quote-date-state="a"]')).toHaveText("Girilen geçerlilik süresi geçmiş");
 await expect(result.locator('[data-quote-date-state="b"]')).toHaveText("Son geçerlilik tarihi girilmedi");
 await form.locator("[name=reserve]").fill("");await expect(result).toBeHidden();
 await form.locator('button[type="submit"]').click();await expect(result).toBeHidden();
 await root.locator("[data-quote-clear-planning]").click();
 await expect(form.locator("[name=budget]")).toHaveValue("");await expect(form.locator("[name=reserve]")).toHaveValue("");await expect(form.locator("[name=checkDate]")).toHaveValue("");
 await expect(form.locator("[name=a-price]")).toHaveValue("90000");
 await form.locator('button[type="submit"]').click();await expect(result).toBeVisible();await expect(result.locator('[data-quote-cash-row]').first()).toBeHidden();await expect(result.locator("[data-quote-date-status]")).toBeHidden();
});

test("selected exact model threshold and independent coverage expose numeric shortfall without certification",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#purchase-review");
 const select=page.locator("[data-equipment-model]"),root=page.locator("#purchase-review");
 await expect(select).toBeEnabled();
 const model=await select.locator("option").evaluateAll(nodes=>nodes.map(n=>({slug:n.value,facts:JSON.parse(n.dataset.reviewFacts||"[]")})).find(m=>m.slug&&m.facts.some(f=>f.value>0&&f.value<999999999)));
 if(!model){await expect(root.locator("[data-screen-controls]")).toHaveAttribute("disabled","");await expect(root.locator("[data-screen-run]")).toBeDisabled();await expect(root.locator("[data-selected-screen]")).toBeHidden();await expect(root.locator("[data-screen-coverage]")).toBeHidden();return}
 await select.selectOption(model.slug);
 const index=model.facts.findIndex(f=>f.value>0&&f.value<999999999);
 await root.locator("[data-screen-fact]").selectOption(String(index));
 await root.locator("[data-screen-min]").fill(String(model.facts[index].value+1));
 await root.locator("[data-screen-run]").click();
 await expect(root.locator("[data-selected-screen]")).toBeVisible();
 await expect(root.locator("[data-selected-screen-rows] li")).toHaveCount(1);
 await expect(root.locator("[data-selected-screen-rows] li")).toContainText("-1 "+model.facts[index].unit);
 await expect(root.locator("[data-screen-coverage-rows] tr")).toHaveCount(1);
 await expect(root.locator("[data-screen-coverage-rows] [data-coverage-state]")).toHaveCount(3);
 await root.locator("[data-screen-min]").fill(String(model.facts[index].value));
 await expect(root.locator("[data-selected-screen]")).toBeHidden();await expect(root.locator("[data-screen-coverage]")).toBeHidden();
 await root.locator("[data-screen-run]").click();await expect(root.locator("[data-selected-screen-rows] li")).toContainText("0 "+model.facts[index].unit);
});
