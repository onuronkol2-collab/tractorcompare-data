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

test("field log reset updates work card scope, distinguishes no matches and guards deletion",async({page})=>{
 const key="tractorvs-field-log-v1",jobs=[{id:"seed-a",date:"2025-01-01",kind:"seed",area:2,fuel:10,hours:1},{id:"seed-b",date:"2026-01-01",kind:"seed",area:4,fuel:20,hours:2}];
 await page.addInitScript(({key,jobs})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(jobs));},{key,jobs});
 await page.goto("/tr/field-lab/#field-log");
 const root=page.locator("#field-log"),card=root.locator("[data-work-card]"),count=root.locator("[data-project-record-count]"),list=root.locator("[data-log-list]");
 const year=root.locator("[data-log-year]"),op=root.locator("[data-log-operation-filter]"),reset=root.locator("[data-project-filter-reset]");
 await expect(count).toHaveText("2 kaydın 2 tanesi gösteriliyor");
 await year.selectOption("2026");await op.selectOption("seed");
 await expect(card.locator("[data-card-kind]")).toBeDisabled();
 await expect(card.locator("[data-card-own]")).toContainText("4 ha");
 await expect(count).toHaveText("2 kaydın 1 tanesi gösteriliyor");
 await reset.click();
 await expect(card.locator("[data-card-kind]")).toBeEnabled();
 await expect(card.locator("[data-card-own]")).toContainText("6 ha");
 await op.selectOption("harrow");
 await expect(count).toHaveText("2 kaydın 0 tanesi gösteriliyor");
 await expect(list).toContainText("Bu filtrelere uyan kayıt yok.");
 await reset.click();
 const remove=list.locator("li").filter({hasText:"2026-01-01"}).getByRole("button",{name:/^Sil /});
 page.once("dialog",d=>d.dismiss());await remove.click();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual(jobs);
 page.once("dialog",d=>d.accept());await remove.click();
 await expect(count).toHaveText("1 kaydın 1 tanesi gösteriliyor");
 await expect(root.locator("[data-log-status]")).toHaveText("Kayıt silindi.");
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual([jobs[0]]);
});
test("backup cancellation invalidates an unapplied preview and preserves the existing section",async({page})=>{
 const key="tractorvs-field-log-v1";
 await page.goto("/tr/field-lab/#farm-backup");
 const root=page.locator("#farm-backup"),file=root.locator("[data-backup-file]"),preview=root.locator("[data-backup-preview]"),apply=root.locator("[data-backup-apply]"),cancel=root.locator("[data-backup-cancel]");
 await expect(preview).toBeDisabled();await expect(cancel).toBeDisabled();
 const initial=await page.evaluate(key=>localStorage.getItem(key),key);
 const backup={format:"tractorvs-farm-backup",version:1,sections:{field:[{id:"cancel-a",date:"2026-01-01",kind:"seed",area:2,fuel:15,hours:1}],machines:[],planner:[],accounts:[]}};
 const choose=()=>file.setInputFiles({name:"test-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(backup))});
 await choose();await preview.click();await expect(apply).toBeEnabled();
 await cancel.click();await expect(file).toHaveValue("");await expect(preview).toBeDisabled();await expect(apply).toBeDisabled();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(initial);
 await choose();await preview.click();await expect(apply).toBeEnabled();
 await root.locator("[data-backup-section]").selectOption("planner");await expect(apply).toBeDisabled();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(initial);
});
test("garage edit mode is explicit and successful save returns to add mode",async({page})=>{
 await page.goto("/tr/field-lab/#machinery");
 const root=page.locator("#machinery"),form=root.locator("form"),list=root.locator("[data-machinery-list]"),submit=form.locator('button[type="submit"]');
 await form.locator("[name=name]").fill("Synthetic A");await form.locator("[name=meter]").fill("15");await submit.click();
 await expect(root.locator("[data-machinery-status]")).toHaveText("Kayıt kaydedildi.");
 await list.getByRole("button",{name:"Sayaçları güncelle Synthetic A",exact:true}).click();
 await expect(submit).toHaveText("Değişiklikleri kaydet");
 await expect(root.locator("[data-machinery-edit-notice]")).toContainText("Synthetic A");
 await form.locator("[name=meter]").fill("25");await submit.click();
 await expect(submit).toHaveText("Makineyi kaydet");
 await expect(root.locator("[data-machinery-edit-notice]")).toHaveText("");
 await expect(list).toContainText("25 h");
 await expect(root.locator("[data-project-record-count]")).toHaveText("1 kaydın 1 tanesi gösteriliyor");
});

test("independent reference search keeps published source links and exports the matching documents",async({page})=>{
 await page.goto("/tr/articles/#test-references");
 const root=page.locator("#test-references"),rows=root.locator("[data-project-search-row]"),input=root.locator("[data-project-query]");
 const total=await rows.count();
 if(!total){await expect(input).toHaveCount(0);await expect(root.locator("[data-test-reference-filtered-export]")).toHaveCount(0);return}
 await expect(input).toBeEnabled();
 const links=await rows.evaluateAll(nodes=>nodes.map(row=>row.dataset.referenceUrl));
 await input.fill("unlikely-nonexistent-tractorvs-984123");
 await expect(root.locator("[data-project-search-row]:visible")).toHaveCount(0);
 await expect(root.locator("[data-test-reference-filtered-export]")).toBeDisabled();
 await expect(root.locator("[data-test-reference-export]")).toBeEnabled();
 await root.locator("[data-project-query-clear]").click();
 await expect(root.locator("[data-project-search-row]:visible")).toHaveCount(total);
 await expect(input).toBeFocused();
 expect(await rows.evaluateAll(nodes=>nodes.map(row=>row.dataset.referenceUrl))).toEqual(links);
 const hostname=new URL(links[0]).hostname;await input.fill(hostname);
 const visible=root.locator("[data-project-search-row]:visible");
 const expected=await visible.evaluateAll(nodes=>nodes.map(row=>({url:row.dataset.referenceUrl,models:row.querySelectorAll("td details a").length,count:Number(row.dataset.referenceCount)})));
 expect(expected.length).toBeGreaterThan(0);
 const pending=page.waitForEvent("download");await root.locator("[data-test-reference-filtered-export]").click();const file=await pending;
 const stream=await file.createReadStream();let content="";for await(const chunk of stream)content+=chunk.toString("utf8");
 expect(content.split("\r\n")).toEqual(["source_url,model_records,linked_technical_entries",...expected.map(row=>'"'+row.url.replaceAll('"','""')+'",'+row.models+','+row.count)]);
});
test("PTO safety guide gives direct access to its examples and valid return links in its reviewed languages",async({page})=>{
 for(const prefix of ["","/tr"]){
  await page.goto(prefix+"/guides/pto-and-power-take-off/");
  const toc=page.locator("#technical-guide-contents");
  await expect(toc).toBeVisible();
  await expect(toc.locator('a[href="#pto-speed-example"]')).toHaveCount(1);
  for(const href of await toc.locator('a[href^="#"]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))))await expect(page.locator(href)).toHaveCount(1);
  await toc.locator('a[href="#pto-speed-example"]').click();
  await expect(page).toHaveURL(/#pto-speed-example$/);
  await page.locator('#pto-speed-example a[href="#technical-guide-contents"]').click();
  await expect(page).toHaveURL(/#technical-guide-contents$/);
 }
});

test("power conversion reset restores the documented default after invalid input",async({page})=>{
 await page.goto("/tr/guides/choosing-a-tractor/#power-converter-heading");
 const root=page.locator("[data-power-converter]"),amount=root.locator("[data-power-amount]"),unit=root.locator("[data-power-unit]"),output=root.locator('[data-power-value="kw"]');
 await expect(amount).toBeEnabled();await unit.selectOption("hp");await amount.fill("250");
 await expect(output).not.toHaveText("100");
 await amount.fill("-1");await expect(root.locator("[data-power-results]")).toBeHidden();await expect(output).toHaveText("—");
 await root.locator("[data-power-reset]").click();await expect(amount).toHaveValue("100");await expect(unit).toHaveValue("kw");await expect(output).toHaveText("100");
 await expect(root.locator("[data-power-error]")).toBeHidden();await expect(amount).toBeFocused();
});

test("brand directory retains last committed query during composition and clear restores the directory",async({page})=>{
 await page.goto("/tr/brands/");
 const cards=page.locator("[data-directory-brand]"),input=page.locator("[data-directory-query]"),sources=page.locator("[data-directory-sources]");
 const count=await cards.count();if(!count)return;
 await expect(input).toBeVisible();
 const key=await cards.first().getAttribute("data-key");expect(key).toBeTruthy();await input.fill(key.slice(0,100));
 const before=await cards.evaluateAll(nodes=>nodes.filter(n=>!n.hidden).map(n=>n.dataset.key));expect(before.length).toBeGreaterThan(0);
 await input.evaluate(el=>{el.dispatchEvent(new CompositionEvent("compositionstart",{bubbles:true}));el.value="unlikely-nonexistent-tractorvs-984123";el.dispatchEvent(new InputEvent("input",{bubbles:true,isComposing:true}))});
 await sources.check();await sources.uncheck();
 expect(await cards.evaluateAll(nodes=>nodes.filter(n=>!n.hidden).map(n=>n.dataset.key))).toEqual(before);
 await input.evaluate(el=>el.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true})));
 await expect(page.locator("[data-directory-brand]:visible")).toHaveCount(0);
 await page.locator("[data-directory-clear]").click();await expect(page.locator("[data-directory-brand]:visible")).toHaveCount(count);
 await expect(input).toHaveValue("");await expect(input).toBeFocused();
});
