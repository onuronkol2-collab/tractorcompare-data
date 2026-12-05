import {test,expect} from "@playwright/test";
import {partitionTenLocales} from "./support/locale-test-cohorts.mjs";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("overview reflects today's saved tasks, calendar and storage failures",async({page})=>{
 await page.goto("/tr/field-lab/#farm-overview");
 const root=page.locator("#farm-overview"),metric=i=>root.locator('[data-overview-metric="'+i+'"]');
 const today=await page.evaluate(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")});
 const form=page.locator("#farm-planner form");
 await expect(form.locator("fieldset")).toBeEnabled();
 await form.locator("[name=kind]").selectOption("task");await form.locator("[name=title]").fill("Synthetic daily task");await form.locator("[name=due]").fill(today);
 await form.locator("button[type=submit]").click();
 await expect(metric(0)).toHaveText("1");
 await expect(root.locator("[data-overview-calendar]")).toContainText("Synthetic daily task");
 await page.reload();await expect(metric(0)).toHaveText("1");
 await page.evaluate(()=>{localStorage.setItem("tractorvs-machinery-v1","{");window.dispatchEvent(new StorageEvent("storage",{key:"tractorvs-machinery-v1"}))});
 await expect(metric(3)).toHaveText("—");
 await expect(metric(0)).toHaveText("1");
 await expect(root.locator("[data-overview-status]")).not.toBeEmpty();
 expect(await page.evaluate(()=>localStorage.getItem("tractorvs-machinery-v1"))).toBe("{");
});
for(const cohort of partitionTenLocales(["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]))test("ten languages expose navigation to actual private farm sections: "+cohort.join(","),async({page})=>{
 test.setTimeout(120000);
 for(const lang of cohort){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/field-lab/");
  const root=page.locator("#farm-overview");await expect(root).toBeVisible();
  await expect(root.locator("[data-overview-month]")).toBeEnabled();
  for(const href of await root.locator("nav a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))))await expect(page.locator(href)).toHaveCount(1);
 }
});

test("calendar filters and export do not include other months or types",async({page})=>{
 await page.goto("/tr/field-lab/#farm-overview");
 await page.evaluate(()=>localStorage.setItem("tractorvs-farm-planner-v1",JSON.stringify([
 {id:"open",kind:"task",title:"Synthetic open",due:"2026-12-01",done:false},
 {id:"service",kind:"maintenance",title:"Synthetic service",due:"2026-12-02",done:true},
 {id:"next",kind:"task",title:"Synthetic next",due:"2027-01-01",done:false}
 ])));
 await page.reload();
 const root=page.locator("#farm-overview"),list=root.locator("[data-overview-calendar]");
 await root.locator("[data-overview-month]").fill("2026-12");
 await root.locator("[data-overview-kind]").selectOption("maintenance");
 await root.locator("[data-overview-state]").selectOption("completed");
 await expect(list).toContainText("Synthetic service");await expect(list).not.toContainText("Synthetic open");
 const pending=page.waitForEvent("download");await root.locator("[data-overview-csv]").click();
 const csv=await readFile(await (await pending).path(),"utf8");expect(csv).toContain("Synthetic service");expect(csv).not.toContain("Synthetic open");expect(csv).not.toContain("Synthetic next");
 await root.locator("[data-overview-state]").selectOption("open");await expect(root.locator("[data-overview-csv]")).toBeDisabled();
});
