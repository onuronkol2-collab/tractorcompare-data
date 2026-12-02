import {test,expect} from "@playwright/test";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("private farm task links resolve uniquely and controls fit a narrow viewport in ten locales",async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:320,height:800});
 for(const lang of locales){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/field-lab/");
  for(const id of ["farm-overview","farm-planner","field-log","machinery","farm-accounts","farm-backup"]){
   const root=page.locator("#"+id);
   await expect(root).toBeVisible();
   const links=root.locator("[data-project-tool-nav] a");
   expect(await links.count()).toBeGreaterThan(0);
   for(const href of await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")))){
    expect(href).toMatch(/^#[a-z0-9-]+$/);
    await expect(page.locator(href)).toHaveCount(1);
   }
   const fit=await root.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return b.left>=-1&&b.right<=document.documentElement.clientWidth+1;
   });
   expect(fit,id+" "+lang).toBe(true);
  }
 }
});
test("investment deep links and repeat clicks open only the requested disclosure",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-plan");
 const own=page.locator("#farm-ownership-plan"),fleet=page.locator("#farm-field-plan");
 await expect(own).toHaveAttribute("open","");
 await expect(fleet).not.toHaveAttribute("open","");
 await own.locator("summary").click();
 await expect(own).not.toHaveAttribute("open","");
 await page.locator('a[data-project-disclosure-link][href="#farm-ownership-plan"]').click();
 await expect(own).toHaveAttribute("open","");
 await page.locator('a[data-project-disclosure-link][href="#farm-field-plan"]').click();
 await expect(fleet).toHaveAttribute("open","");
});

test("planner filter reset preserves pending input and saved records; broken storage remains fail-closed",async({page})=>{
 const key="tractorvs-farm-planner-v1",rows=[{id:"reset-task",kind:"task",title:"Synthetic task",due:"2026-12-02",done:false},{id:"reset-service",kind:"maintenance",title:"Synthetic service",due:"2026-12-02",done:true}];
 await page.addInitScript(({key,rows})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(rows));},{key,rows});
 await page.goto("/tr/field-lab/#farm-planner");
 const root=page.locator("#farm-planner"),form=root.locator("[data-planner-form]"),kind=root.locator("[data-planner-kind]"),state=root.locator("[data-planner-state]"),list=root.locator("[data-planner-list]"),reset=root.locator("[data-project-filter-reset]");
 await expect(reset).toBeEnabled();
 await form.locator("[name=title]").fill("Pending unsaved draft");
 await kind.selectOption("maintenance");await state.selectOption("completed");
 await expect(list).toContainText("Synthetic service");await expect(list).not.toContainText("Synthetic task");
 await reset.click();
 await expect(kind).toHaveValue("");await expect(state).toHaveValue("");await expect(list).toContainText("Synthetic task");
 await expect(form.locator("[name=title]")).toHaveValue("Pending unsaved draft");
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual(rows);
 await page.evaluate(key=>{localStorage.setItem(key,"{");window.dispatchEvent(new StorageEvent("storage",{key}));},key);
 await expect(reset).toBeDisabled();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe("{");
});
test("irrigation reset retires the calculated download and leaves neighboring estimates alone",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#estimate-irrigation");
 const form=page.locator('form[data-estimate="irrigation"]'),energy=page.locator('form[data-estimate="energy"]');
 await expect(form.locator("[name=area]")).toBeEnabled();
 await energy.locator("[name=power]").fill("30");
 for(const [name,value] of [["area","1"],["depth","10"],["efficiency","50"]])await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();
 await expect(form.locator("[data-estimate-download]")).toBeEnabled();
 await expect(form.locator("[data-estimate-result]").first()).not.toHaveText("—");
 await form.locator("[data-project-input-reset]").click();
 await expect(form.locator("[name=area]")).toHaveValue("");
 await expect(form.locator("[data-estimate-download]")).toBeDisabled();
 await expect(form.locator("[data-estimate-result]").first()).toHaveText("—");
 await expect(energy.locator("[name=power]")).toHaveValue("30");
});
test("field planning reset restores default slot visibility and bounds",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-field-plan");
 const form=page.locator('form[data-planning="fleet"]'),count=form.locator("[name=operationCount]");
 await count.selectOption("4");
 await expect(form.locator('[data-task-slot="4"]')).toBeVisible();
 await form.locator('[name="4-area"]').fill("12");
 await form.locator("[data-project-input-reset]").click();
 await expect(count).toHaveValue("2");
 await expect(form.locator('[data-task-slot="4"]')).toBeHidden();
 await expect(form.locator('[data-task-slot="4"]')).toBeDisabled();
 await expect(form.locator('[name="4-area"]')).toHaveValue("");
 await expect(form.locator("[data-planning-results]")).toBeHidden();
});
