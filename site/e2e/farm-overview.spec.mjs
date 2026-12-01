import {test,expect} from "@playwright/test";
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
test("ten languages expose navigation to actual private farm sections",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/field-lab/");
  const root=page.locator("#farm-overview");await expect(root).toBeVisible();
  await expect(root.locator("[data-overview-month]")).toBeEnabled();
  for(const href of await root.locator("nav a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))))await expect(page.locator(href)).toHaveCount(1);
 }
});
