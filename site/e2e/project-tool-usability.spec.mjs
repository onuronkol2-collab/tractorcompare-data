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
   const hrefs=await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")));
   for(const href of hrefs)expect(href).toMatch(/^#[a-z0-9-]+$/);
   // Same read-only document and exact uniqueness assertion for every link.
   // Limit parallel protocol reads; do not combine navigation or mutations.
   for(let i=0;i<hrefs.length;i+=4){
    await Promise.all(hrefs.slice(i,i+4).map(href=>expect(page.locator(href)).toHaveCount(1)));
   }
   const fit=await root.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return b.left>=-1&&b.right<=document.documentElement.clientWidth+1;
   });
   expect(fit,id+" "+lang).toBe(true);
   const overflowing=await root.evaluate(el=>Array.from(el.querySelectorAll("input:not([type=checkbox]):not([type=radio]),select,textarea,button")).filter(control=>{
    if(!control.getClientRects().length||getComputedStyle(control).visibility==="hidden")return false;
    const b=control.getBoundingClientRect();
    return b.width>0&&(b.left<-1||b.right>document.documentElement.clientWidth+1);
   }).map(control=>control.getAttribute("name")||control.tagName));
   expect(overflowing,id+" "+lang+" visible controls").toEqual([]);
  }
 }
});
test("investment deep links and repeat clicks open only the requested disclosure",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-plan");
 const own=page.locator("#farm-ownership-plan"),fleet=page.locator("#farm-field-plan");
 // Both forms now contain a nested report preview. A descendant-only
 // summary locator is ambiguous even when its second match is hidden.
 for(const [panel,mode] of [[own,"investment"],[fleet,"fleet"]]){
  await expect(panel.locator(":scope > summary")).toHaveCount(1);
  await expect(panel.locator('[data-project-report-preview] > summary')).toHaveCount(1);
  await expect(panel.locator("summary")).toHaveCount(2);
  await expect(panel.locator(':scope > form[data-planning="'+mode+'"]')).toHaveCount(1);
  await expect(panel.locator("[data-project-report-preview]")).toBeHidden();
  await expect(panel.locator("[data-project-report-preview]")).toHaveJSProperty("open",false);
 }
 await expect(own).toHaveAttribute("open","");
 await expect(fleet).not.toHaveAttribute("open","");
 await own.locator(":scope > summary").click();
 await expect(own).not.toHaveAttribute("open","");
 await page.locator('[data-investment-planning] a[data-project-disclosure-link][href="#farm-ownership-plan"]').click();
 await expect(own).toHaveAttribute("open","");
 await page.locator('a[data-project-disclosure-link][href="#farm-field-plan"]').click();
 await expect(fleet).toHaveAttribute("open","");
 await fleet.locator(":scope > summary").click();
 await expect(fleet).not.toHaveAttribute("open","");
 await expect(own).toHaveAttribute("open","");
 await fleet.locator(":scope > summary").click();
 await expect(fleet).toHaveAttribute("open","");
 await expect(fleet.locator(':scope > form[data-planning="fleet"]')).toBeVisible();
 await expect(own.locator(':scope > form[data-planning="investment"]')).toBeVisible();
 for(const panel of [own,fleet]){
  await expect(panel.locator("[data-project-report-preview]")).toBeHidden();
  await expect(panel.locator("[data-project-report-preview]")).toHaveJSProperty("open",false);
 }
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
 await expect(form.locator('[data-task-slot="4"]')).toHaveAttribute("disabled","");
 await expect(form.locator('[name="4-area"]')).toBeDisabled();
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
test("reviewed PTO guide keeps valid original section links and the worked example",async({page})=>{
 for(const prefix of ["","/tr"]){
  await page.goto(prefix+"/guides/pto-and-power-take-off/#pto-speed-example");
  const toc=page.locator(".learn-toc");await expect(toc).toBeVisible();
  for(const href of await toc.locator('a[href^="#"]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")))){
   const id=href.slice(1);expect(await page.evaluate(id=>Array.from(document.querySelectorAll("[id]")).filter(el=>el.id===id).length,id)).toBe(1);
  }
  await expect(page.locator("#pto-speed-example")).toBeVisible();
  const cross=page.locator('#pto-speed-example a[href$="#pto-comparison-example"]');await expect(cross).toHaveCount(1);
  await cross.click();await expect(page.locator("#pto-comparison-example")).toBeVisible();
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

test("unfinished local drafts survive editing and cancellation without extra stored records",async({page})=>{
 const data={
 "tractorvs-farm-planner-v1":[{id:"task-a",kind:"task",title:"Saved task",due:"2026-12-01",done:false}],
 "tractorvs-field-log-v1":[{id:"job-a",date:"2026-12-01",kind:"seed",area:2,fuel:15,hours:1}],
 "tractorvs-machinery-v1":[{id:"machine-a",name:"Saved machine",meter:15,target:40}],
 "tractorvs-farm-accounts-v1":[{id:"cash-a",type:"cash",date:"2026-12-01",label:"Saved income",kind:"income",currency:"TRY",amount:1200}]
 };
 await page.addInitScript(data=>{for(const [key,rows] of Object.entries(data))if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(rows))},data);
 await page.goto("/tr/field-lab/");
 const planner=page.locator("#farm-planner"),pform=planner.locator("form");
 await pform.locator("[name=title]").fill("Pending task");await pform.locator("[name=due]").fill("2027-05-01");
 await planner.getByRole("button",{name:"Düzenle Saved task",exact:true}).click();
 await expect(pform.locator("[name=title]")).toHaveValue("Saved task");
 await pform.locator("[name=title]").fill("Updated saved task");await pform.locator('button[type="submit"]').click();
 await expect(pform.locator("[name=title]")).toHaveValue("Pending task");await expect(pform.locator("[name=due]")).toHaveValue("2027-05-01");
 const log=page.locator("#field-log"),lform=log.locator("form");
 await lform.locator("[name=unit]").selectOption("decare");await lform.locator("[name=area]").fill("55");await lform.locator("[name=fuel]").fill("7");
 await log.locator("[data-log-list]").getByRole("button",{name:/^Düzenle /}).click();
 await expect(lform.locator("[name=area]")).toHaveValue("2");await lform.locator("[data-log-cancel]").click();
 await expect(lform.locator("[name=unit]")).toHaveValue("decare");await expect(lform.locator("[name=area]")).toHaveValue("55");await expect(lform.locator("[name=fuel]")).toHaveValue("7");
 const garage=page.locator("#machinery"),gform=garage.locator("form");
 await gform.locator("[name=name]").fill("Pending machine");await gform.locator("[name=meter]").fill("50");
 await garage.getByRole("button",{name:"Sayaçları güncelle Saved machine",exact:true}).click();
 await gform.locator("[data-machinery-cancel]").click();await expect(gform.locator("[name=name]")).toHaveValue("Pending machine");await expect(gform.locator("[name=meter]")).toHaveValue("50");
 const account=page.locator("#farm-accounts"),cash=account.locator('[data-account-form="cash"]');
 await cash.locator("[name=label]").fill("Pending income");await cash.locator("[name=amount]").fill("42");
 await account.locator('[data-account-edit="cash-a"]').click();await cash.locator("[data-account-cancel]").click();
 await expect(cash.locator("[name=label]")).toHaveValue("Pending income");await expect(cash.locator("[name=amount]")).toHaveValue("42");
 const saved=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,JSON.parse(localStorage.getItem(key))])),Object.keys(data));
 expect(saved["tractorvs-farm-planner-v1"]).toEqual([{...data["tractorvs-farm-planner-v1"][0],title:"Updated saved task"}]);
 for(const key of Object.keys(data).filter(key=>!key.includes("planner")))expect(saved[key]).toEqual(data[key]);
});
test("field planning report includes submitted values and refuses a silent stale change",async({page})=>{
 await page.goto("/guides/farm-cost-calculator/#farm-field-plan");
 const form=page.locator('form[data-planning="fleet"]'),panel=form.locator("[data-project-report-preview]");
 await form.locator('[name="operationCount"]').selectOption("1");
 for(const [name,value] of Object.entries({dailyHours:"8",availableDays:"5","1-area":"60","1-passes":"1","1-width":"2","1-speed":"5","1-efficiency":"100","1-fuel":"4","1-price":"2","1-other":"1"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('[name="1-unit"]').selectOption("ha");
 await form.locator('button[type="submit"]').click();
 await expect(form.locator("[data-planning-results]")).toBeVisible();await expect(panel).toBeVisible();
 await panel.locator("summary").click();
 const report=await panel.locator("textarea").inputValue();
 expect(report).toContain("Entered values");expect(report).toContain(": 60");expect(report).toContain(": 8");
 await panel.locator("summary").click();await form.locator('[name="1-area"]').evaluate(el=>el.value="61");
 await panel.locator("summary").click();await expect(panel).toBeHidden();await expect(form.locator("[data-planning-results]")).toBeHidden();await expect(panel.locator("textarea")).toHaveValue("");
});
test("manual estimate report is readable without downloading and never survives an edit",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#estimate-irrigation");
 const form=page.locator('form[data-estimate="irrigation"]'),panel=form.locator("[data-project-report-preview]");
 for(const [name,value] of Object.entries({area:"2",depth:"10",efficiency:"80"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();
 await expect(panel).toBeVisible();await panel.locator("summary").click();
 await expect(panel.locator("textarea")).toHaveValue(/Brüt su \(m³\): 250/);
 await form.locator("[name=area]").fill("3");await expect(panel).toBeHidden();await expect(panel.locator("textarea")).toHaveValue("");
});
test("calendar month controls preserve filters and stop at the exact boundaries",async({page})=>{
 await page.goto("/tr/field-lab/#farm-calendar");
 const root=page.locator("#farm-overview"),month=root.locator("[data-overview-month]"),prev=root.locator("[data-overview-prev]"),next=root.locator("[data-overview-next]");
 await expect(month).toBeEnabled();await root.locator("[data-overview-kind]").selectOption("maintenance");
 await month.fill("2026-12");await month.dispatchEvent("change");await next.click();
 await expect(month).toHaveValue("2027-01");await expect(root.locator("[data-overview-kind]")).toHaveValue("maintenance");
 await prev.click();await expect(month).toHaveValue("2026-12");
 await month.fill("1900-01");await month.dispatchEvent("change");await expect(prev).toBeDisabled();await expect(next).toBeEnabled();
 await month.fill("2100-12");await month.dispatchEvent("change");await expect(next).toBeDisabled();await expect(prev).toBeEnabled();
});
test("learning reset is independent from model search",async({page})=>{
 await page.goto("/tr/articles/#knowledge-path");const root=page.locator("#knowledge-path"),checks=root.locator("[data-learning-read]"),reset=root.locator("[data-learning-reset]"),query=root.locator("[data-knowledge-query]");
 await expect(reset).toBeDisabled();await query.fill("synthetic-missing-model");
 await checks.first().check();await expect(reset).toBeEnabled();await reset.click();
 await expect(checks.first()).not.toBeChecked();await expect(reset).toBeDisabled();await expect(query).toHaveValue("synthetic-missing-model");
});
