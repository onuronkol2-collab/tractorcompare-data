import {test,expect} from "@playwright/test";
import {partitionTenLocales} from "./support/locale-test-cohorts.mjs";
import {readFile} from "node:fs/promises";
const plannerKey="tractorvs-farm-planner-v1";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.addInitScript(()=>{try{localStorage.setItem("tractorvs_analytics_choice_v3","rejected")}catch{}});
});
test("private farm tasks can be added, completed, reopened and deleted after reload",async({page})=>{
 await page.goto("/tr/field-lab/#farm-planner");
 const root=page.locator("#farm-planner"),form=root.locator("form"),list=root.locator("[data-planner-list]");
 await expect(form.locator("fieldset")).toBeEnabled();
 await form.locator("[name=kind]").selectOption("maintenance");
 await form.locator("[name=title]").fill("Synthetic service A");
 await form.locator("[name=due]").fill("2000-01-01");
 await form.locator("button[type=submit]").click();
 await expect(list).toContainText("Gecikmiş");
 await expect(list).toContainText("Synthetic service A");
 await page.reload();
 await expect(list).toContainText("Synthetic service A");
 await list.getByRole("button",{name:"Tamamla Synthetic service A",exact:true}).click();
 await expect(list).toContainText("Tamamlandı");
 await list.getByRole("button",{name:"Yeniden aç Synthetic service A",exact:true}).click();
 await expect(list).toContainText("Gecikmiş");
 page.once("dialog",d=>d.dismiss());
 await list.getByRole("button",{name:"Sil Synthetic service A",exact:true}).click();
 await expect(list).toContainText("Synthetic service A");
 page.once("dialog",d=>d.accept());
 await list.getByRole("button",{name:"Sil Synthetic service A",exact:true}).click();
 await expect(list).not.toContainText("Synthetic service A");
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),plannerKey)).toEqual([]);
 expect(page.url()).not.toContain("Synthetic");
});
test("invalid planner storage fails closed without overwriting",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(key=>localStorage.setItem(key,"{"),plannerKey);
 await page.reload();
 const root=page.locator("#farm-planner");
 await expect(root.locator("fieldset")).toHaveAttribute("disabled","");await expect(root.locator("fieldset input").first()).toBeDisabled();
 await expect(root.locator("[data-planner-status]")).not.toBeEmpty();
 expect(await page.evaluate(key=>localStorage.getItem(key),plannerKey)).toBe("{");
});
for(const cohort of partitionTenLocales(locales)) test("all ten locale home links lead to an enabled same-language planner: "+cohort.join(","),async({page})=>{
 test.setTimeout(120000);
 for(const lang of cohort){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/");
  const link=page.locator('a[href="'+prefix+'/field-lab/#farm-planner"]');
  await expect(link).toHaveCount(1);
  const heading=await link.locator("h3").innerText();
  await page.goto(prefix+"/field-lab/#farm-planner");
  await expect(page.locator("#farm-planner h2")).toHaveText(heading);
  await expect(page.locator("#farm-planner fieldset")).toBeEnabled();
 }
});
test("field records persist and year-filtered CSV contains only selected jobs",async({page})=>{
 await page.goto("/tr/field-lab/#field-log");
 const root=page.locator("#field-log"),form=root.locator("form");
 for(const [date,area,fuel,hours] of [["2025-01-01","2","10","1"],["2026-01-01","4","40","2"]]){
  await form.locator("[name=date]").fill(date);
  await form.locator("[name=area]").fill(area);
  await form.locator("[name=fuel]").fill(fuel);
  await form.locator("[name=hours]").fill(hours);
  await form.locator("button[type=submit]").click();
 }
 await page.reload();
 const list=root.locator("[data-log-list]");
 await expect(list.locator("li")).toHaveCount(2);
 await root.locator("[data-log-year]").selectOption("2026");
 await expect(list.locator("li")).toHaveCount(1);
 await expect(list).toContainText("2026-01-01");
 const pending=page.waitForEvent("download");
 await root.locator("[data-log-export]").click();
 const download=await pending;
 expect(await readFile(await download.path(),"utf8")).toBe("date,operation,area_ha,diesel_l,hours\r\n2026-01-01,plough,4,40,2");
});

test("private machine register and service target survive reload and editing",async({page})=>{
 await page.goto("/tr/field-lab/#machinery");
 const root=page.locator("#machinery"),form=root.locator("form"),list=root.locator("[data-machinery-list]");
 await expect(form.locator("fieldset")).toBeEnabled();
 await form.locator("[name=name]").fill("Synthetic tractor");
 await form.locator("[name=meter]").fill("100");
 await form.locator("[name=target]").fill("150");
 await form.locator("button[type=submit]").click();
 await expect(list).toContainText("Bakıma kalan saat: 50");
 await page.reload();
 await list.getByRole("button",{name:"Sayaçları güncelle Synthetic tractor",exact:true}).click();
 await form.locator("[name=meter]").fill("151");
 await form.locator("button[type=submit]").click();
 await expect(list).toContainText("Bakım zamanı geldi");
 await page.reload();
 await expect(list).toContainText("Bakım zamanı geldi");
 page.once("dialog",d=>d.accept());
 await list.getByRole("button",{name:"Sil Synthetic tractor",exact:true}).click();
 await expect(list).not.toContainText("Synthetic tractor");
});
test("fuel estimate uses only selected records, clears on invalid price and is not persisted",async({page})=>{
 await page.goto("/tr/field-lab/#field-log");
 await page.evaluate(()=>localStorage.setItem("tractorvs-field-log-v1",JSON.stringify([{id:"a",date:"2025-01-01",kind:"seed",area:2,fuel:10,hours:1},{id:"b",date:"2026-01-01",kind:"seed",area:4,fuel:40,hours:2}])));
 await page.reload();
 const root=page.locator("#field-log"),price=root.locator("[data-log-price]");
 await root.locator("[data-log-year]").selectOption("2026");
 await price.fill("2");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("80");
 await expect(root.locator("[data-log-cost-area]")).toHaveText("20");
 await price.fill("-1");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("—");
 await price.fill("2");
 await page.reload();
 await expect(price).toHaveValue("");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("—");
});
test("damaged field records are preserved and writing is disabled",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(()=>localStorage.setItem("tractorvs-field-log-v1","{"));
 await page.reload();
 const root=page.locator("#field-log");
 await expect(root.locator("[data-log-ready]")).toHaveAttribute("disabled","");await expect(root.locator("[data-log-ready] input").first()).toBeDisabled();
 await expect(root.locator("[data-log-cost-controls]")).toHaveAttribute("disabled","");await expect(root.locator("[data-log-cost-controls] input").first()).toBeDisabled();
 await expect(root.locator("[data-log-status]")).not.toBeEmpty();
 expect(await page.evaluate(()=>localStorage.getItem("tractorvs-field-log-v1"))).toBe("{");
});

test("cash records remain separate by currency and harvest uses converted area",async({page})=>{
 await page.goto("/tr/field-lab/#farm-accounts");
 const root=page.locator("#farm-accounts"),cash=root.locator('[data-account-form="cash"]'),harvest=root.locator('[data-account-form="harvest"]'),summary=root.locator("[data-account-summary]");
 await expect(cash.locator("fieldset")).toBeEnabled();
 for(const [kind,currency,amount,label] of [["income","TRY","1200","Synthetic sale"],["expense","TRY","200","Synthetic fuel"],["income","USD","50","Synthetic USD"]]){
  await cash.locator("[name=kind]").selectOption(kind);
  await cash.locator("[name=currency]").selectOption(currency);
  await cash.locator("[name=amount]").fill(amount);
  await cash.locator("[name=label]").fill(label);
  await cash.locator("[name=date]").fill("2026-12-01");
  await cash.locator("button[type=submit]").click();
 }
 await harvest.locator("[name=label]").fill("Synthetic wheat");
 await harvest.locator("[name=unit]").selectOption("decare");
 await harvest.locator("[name=area]").fill("20");
 await harvest.locator("[name=kg]").fill("1000");
 await harvest.locator("[name=date]").fill("2025-12-01");
 await harvest.locator("button[type=submit]").click();
 await page.reload();
 await expect(summary).toContainText("TRY");
 await expect(summary).toContainText("USD");
 await expect(summary).toContainText("Synthetic wheat");
 const data=await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-farm-accounts-v1")));
 expect(data).toHaveLength(4);
 expect(data.find(x=>x.type==="harvest").area).toBe(2);
 await root.locator("[data-account-year]").selectOption("2026");
 await expect(summary).not.toContainText("Synthetic wheat");
 await expect(summary).toContainText("Net kayıtlı nakit akışı: 1.000");
 await root.locator("[data-account-year]").selectOption("2025");
 await expect(summary).not.toContainText("TRY");
 await expect(summary).toContainText("Verim (kg/ha): 500");
 const pending=page.waitForEvent("download");
 await root.locator("[data-account-export]").click();
 const download=await pending;
 const exported=JSON.parse(await readFile(await download.path(),"utf8"));
 expect(exported.records).toEqual(data);
});
test("malformed farm accounts are never overwritten",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(()=>localStorage.setItem("tractorvs-farm-accounts-v1","{"));
 await page.reload();
 const root=page.locator("#farm-accounts");
 await expect(root.locator("fieldset").first()).toHaveAttribute("disabled","");await expect(root.locator("fieldset").first().locator("input").first()).toBeDisabled();
 await expect(root.locator("fieldset").last()).toHaveAttribute("disabled","");await expect(root.locator("fieldset").last().locator("input").first()).toBeDisabled();
 await expect(root.locator("[data-account-status]")).not.toBeEmpty();
 expect(await page.evaluate(()=>localStorage.getItem("tractorvs-farm-accounts-v1"))).toBe("{");
});

test("machine-linked field records accept decares and filter recorded fuel",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(()=>localStorage.setItem("tractorvs-machinery-v1",JSON.stringify([{id:"m1",name:"Synthetic tractor",meter:100,target:null}])));
 await page.reload();
 const root=page.locator("#field-log"),form=root.locator("form");
 await form.locator("[name=unit]").selectOption("decare");
 await form.locator("[name=machine]").selectOption("m1");
 await form.locator("[name=area]").fill("20");
 await form.locator("[name=fuel]").fill("15");
 await form.locator("[name=hours]").fill("1");
 await form.locator("button[type=submit]").click();
 await root.locator("[data-log-machine-filter]").selectOption("id:m1");
 await expect(root.locator("[data-log-list]")).toContainText("Synthetic tractor");
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-field-log-v1"))[0].area)).toBe(2);
 await root.locator("[data-log-price]").fill("2");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("30");
 await root.locator("[data-log-machine-filter]").selectOption("unassigned");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("—");
});
test("backup preview, additive restore and duplicate rejection",async({page})=>{
 await page.goto("/tr/field-lab/#farm-backup");
 const root=page.locator("#farm-backup");
 const backup={format:"tractorvs-farm-backup",version:1,sections:{field:[{id:"a",date:"2026-01-01",kind:"seed",area:2,fuel:15,hours:1}],machines:[],planner:[],accounts:[]}};
 const file=root.locator("[data-backup-file]");
 const choose=async b=>file.setInputFiles({name:"test.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(b))});
 await choose(backup);await root.locator("[data-backup-preview]").click();
 await expect(root.locator("[data-backup-apply]")).toBeEnabled();
 page.once("dialog",d=>d.accept());
 await root.locator("[data-backup-apply]").click();
 await expect(root.locator("[data-backup-status]")).toHaveText("Bölüm geri yüklendi.");
 await root.locator("[data-backup-preview]").click();
 await expect(root.locator("[data-backup-apply]")).toBeDisabled();
 backup.sections.field[0].fuel=99;
 await choose(backup);await root.locator("[data-backup-preview]").click();
 await expect(root.locator("[data-backup-status]")).toContainText("Çakışma");
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-field-log-v1"))[0].fuel)).toBe(15);
});

test("season and machine filtering and anonymous work card sharing",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(()=>{
 localStorage.setItem("tractorvs-machinery-v1",JSON.stringify([{id:"machine-a",name:"Private tractor",meter:100,target:150}]));
 localStorage.setItem("tractorvs-farm-planner-v1",JSON.stringify([{id:"p1",kind:"maintenance",title:"Service A",due:"2026-12-02",done:false,machineId:"machine-a"},{id:"p2",kind:"task",title:"Task B",due:"2025-01-01",done:false}]));
 localStorage.setItem("tractorvs-field-log-v1",JSON.stringify([{id:"private-id",machineId:"machine-a",date:"2026-11-01",kind:"seed",area:4,fuel:20,hours:2}]));
 });
 await page.reload();
 const planner=page.locator("#farm-planner");
 await planner.locator("[data-planner-year]").selectOption("2026");
 await planner.locator("[data-planner-kind]").selectOption("maintenance");
 await planner.locator("[data-planner-machine]").selectOption("id:machine-a");
 await expect(planner.locator("[data-planner-list]")).toContainText("Service A");
 await expect(planner.locator("[data-planner-list]")).not.toContainText("Task B");
 const log=page.locator("#field-log");
 await expect(log.locator("[data-log-machine-breakdown]")).toContainText("Private tractor");
 const card=log.locator("[data-work-card]");
 await card.locator("[data-card-kind]").selectOption("seed");
 const pending=page.waitForEvent("download");await card.locator("[data-card-download]").click();const d=await pending;
 const exported=JSON.parse(await readFile(await d.path(),"utf8"));
 expect(exported).toEqual({format:"tractorvs-work-card",version:1,kind:"seed",count:1,area:4,fuel:20,hours:2});
 await card.locator("[data-card-import]").setInputFiles({name:"other.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...exported,fuel:40}))});
 await expect(card.locator("[data-card-comparison]")).toBeVisible();
 await expect(card.locator("[data-card-metrics] tr")).toHaveCount(3);
 await expect(card.locator("[data-card-metrics] tr").first()).toContainText("%50");
 await log.locator("[data-log-operation-filter]").selectOption("seed");
 await expect(card.locator("[data-card-kind]")).toBeDisabled();
 await log.locator("[data-log-operation-filter]").selectOption("");
 await expect(card.locator("[data-card-kind]")).toBeEnabled();
 await card.locator("[data-card-import]").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...exported,id:"secret"}))});
 await expect(card.locator("[data-card-comparison]")).toBeHidden();
 await expect(card.locator("[data-card-status]")).not.toBeEmpty();
});

test("planner reschedules an existing task and rejects a stale edit without losing typed input",async({page})=>{
 await page.goto("/tr/field-lab/#farm-planner");
 const entry={id:"edit-one",kind:"task",title:"Original task",due:"2026-12-01",done:false};
 await page.evaluate(e=>localStorage.setItem("tractorvs-farm-planner-v1",JSON.stringify([e])),entry);
 await page.reload();
 const root=page.locator("#farm-planner"),form=root.locator("form"),list=root.locator("[data-planner-list]");
 await list.getByRole("button",{name:"Düzenle Original task",exact:true}).click();
 await form.locator("[name=title]").fill("Updated task");await form.locator("[name=due]").fill("2027-01-05");
 await form.getByRole("button",{name:"Değişiklikleri kaydet",exact:true}).click();
 await expect(list).toContainText("Updated task");
 await root.locator("[data-planner-state]").selectOption("completed");await expect(list).not.toContainText("Updated task");
 await root.locator("[data-planner-state]").selectOption("open");
 await list.getByRole("button",{name:"Düzenle Updated task",exact:true}).click();
 await form.locator("[name=title]").fill("Unsaved private draft");
 await page.evaluate(()=>{const key="tractorvs-farm-planner-v1",rows=JSON.parse(localStorage.getItem(key));rows[0].title="Changed elsewhere";localStorage.setItem(key,JSON.stringify(rows))});
 await form.getByRole("button",{name:"Değişiklikleri kaydet",exact:true}).click();
 await expect(form.locator("[name=title]")).toHaveValue("Unsaved private draft");
 await expect(root.locator("[data-planner-status]")).toContainText("değişmiş");
 await form.getByRole("button",{name:"Düzenlemeyi iptal et",exact:true}).click();
 await expect(list).toContainText("Changed elsewhere");
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-farm-planner-v1")));
 expect(saved).toEqual([{...entry,title:"Changed elsewhere",due:"2027-01-05"}]);
});

test("field job editing preserves identity and operation-filtered totals and export",async({page})=>{
 await page.goto("/tr/field-lab/#field-log");
 const a={id:"one",date:"2026-12-01",kind:"plough",area:2,fuel:10,hours:1},b={...a,id:"two",kind:"seed",area:8,fuel:80};
 await page.evaluate(rows=>localStorage.setItem("tractorvs-field-log-v1",JSON.stringify(rows)),[a,b]);await page.reload();
 const root=page.locator("#field-log"),form=root.locator("form"),list=root.locator("[data-log-list]");
 await root.locator("[data-log-operation-filter]").selectOption("plough");await expect(list.locator("li")).toHaveCount(1);
 await list.getByRole("button",{name:/^Düzenle /}).click();
 await expect(form.locator("[name=unit]")).toHaveValue("ha");await form.locator("[name=area]").fill("4");await form.locator("[name=fuel]").fill("20");
 await form.locator("button[type=submit]").click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-field-log-v1")));
 expect(saved).toEqual([{...a,area:4,fuel:20},b]);
 await root.locator("[data-log-price]").fill("2");
 await expect(root.locator("[data-log-cost-total]")).toHaveText("40");
 const pending=page.waitForEvent("download");await root.locator("[data-log-export]").click();
 const d=await pending;expect(await readFile(await d.path(),"utf8")).toBe("date,operation,area_ha,diesel_l,hours\r\n2026-12-01,plough,4,20,1");
 await list.getByRole("button",{name:/^Düzenle /}).click();await form.locator("[name=fuel]").fill("30");
 await page.evaluate(()=>{const key="tractorvs-field-log-v1",rows=JSON.parse(localStorage.getItem(key));rows[0].fuel=25;localStorage.setItem(key,JSON.stringify(rows))});
 await form.locator("button[type=submit]").click();await expect(form.locator("[name=fuel]")).toHaveValue("30");await expect(root.locator("[data-log-status]")).toContainText("değişmiş");
 await form.locator("[data-log-cancel]").click();
 await expect(root.locator("[data-log-cost-total]")).toHaveText("50");
});

test("oversized work card can be cleared and a zero-baseline card compares without infinite percentages",async({page})=>{
 await page.goto("/tr/field-lab/#field-log");
 await page.evaluate(()=>localStorage.setItem("tractorvs-field-log-v1",JSON.stringify([{id:"one",date:"2026-12-01",kind:"seed",area:2,fuel:10,hours:1}])));
 await page.reload();
 const root=page.locator("#field-log"),card=root.locator("[data-work-card]");
 await root.locator("[data-log-operation-filter]").selectOption("seed");
 await expect(card.locator("[data-card-kind]")).toHaveValue("seed");
 await card.locator("[data-card-import]").setInputFiles({name:"large.json",mimeType:"application/json",buffer:Buffer.alloc(4097,65)});
 await expect(card.locator("[data-card-status]")).not.toBeEmpty();
 await expect(card.locator("[data-card-import]")).toHaveValue("");
 await card.locator("[data-card-clear]").click();
 await expect(card.locator("[data-card-status]")).toHaveText("");
 await card.locator("[data-card-import]").setInputFiles({name:"zero.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"tractorvs-work-card",version:1,kind:"seed",count:1,area:2,fuel:0,hours:1}))});
 await expect(card.locator("[data-card-comparison]")).toBeVisible();
 await expect(card.locator("[data-card-metrics] tr").first().locator("td").last()).toHaveText("—");
 await expect(card.locator("[data-card-metrics]")).not.toContainText("Infinity");
});

test("farm accounts edit, filter CSV and preserve input against external changes",async({page})=>{
 await page.goto("/tr/field-lab/#farm-accounts");
 const initial=[{id:"a",type:"cash",date:"2026-12-01",label:"Synthetic sale",kind:"income",currency:"TRY",amount:1200},{id:"h",type:"harvest",date:"2026-01-01",label:"Synthetic wheat",area:2,kg:1000}];
 await page.evaluate(rows=>localStorage.setItem("tractorvs-farm-accounts-v1",JSON.stringify(rows)),initial);
 await page.reload();
 const root=page.locator("#farm-accounts"),cash=root.locator('[data-account-form="cash"]');
 await root.locator('[data-account-edit="a"]').click();
 await expect(cash.locator("[name=amount]")).toHaveValue("12.00");
 await cash.locator("[name=amount]").fill("20");
 await cash.locator("button[type=submit]").click();
 let rows=await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-farm-accounts-v1")));
 expect(rows).toEqual([{...initial[0],amount:2000},initial[1]]);
 await expect(root.locator("[data-account-status]")).toHaveText("Kayıt kaydedildi.");
 await root.locator("[data-account-month]").selectOption("12");
 await root.locator("[data-account-type]").selectOption("cash");
 await expect(root.locator("[data-account-list]")).not.toContainText("Synthetic wheat");
 const pending=page.waitForEvent("download");await root.locator("[data-account-csv]").click();
 const contents=await readFile(await (await pending).path(),"utf8");
 expect(contents).toContain('"2000"');expect(contents).not.toContain("Synthetic wheat");
 await root.locator('[data-account-edit="a"]').click();
 await cash.locator("[name=amount]").fill("30");
 await page.evaluate(()=>{const rows=JSON.parse(localStorage.getItem("tractorvs-farm-accounts-v1"));rows[0].amount=2400;localStorage.setItem("tractorvs-farm-accounts-v1",JSON.stringify(rows));window.dispatchEvent(new Event("tractorvs-farm-records-changed"))});
 await cash.locator("button[type=submit]").click();
 await expect(cash.locator("[name=amount]")).toHaveValue("30");
 await expect(root.locator("[data-account-status]")).not.toBeEmpty();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-farm-accounts-v1"))[0].amount)).toBe(2400);
 await cash.locator("[data-account-cancel]").click();
 await expect(cash.locator("[name=amount]")).toHaveValue("");
});

test("account export never widens a selected year after the last matching record disappears",async({page})=>{
 await page.goto("/tr/field-lab/#farm-accounts");
 await page.evaluate(()=>localStorage.setItem("tractorvs-farm-accounts-v1",JSON.stringify([
 {id:"old",type:"cash",date:"2025-01-01",label:"Old",kind:"income",currency:"TRY",amount:100},
 {id:"new",type:"cash",date:"2026-01-01",label:"New",kind:"income",currency:"TRY",amount:200}
 ])));await page.reload();
 const root=page.locator("#farm-accounts");
 await root.locator("[data-account-year]").selectOption("2025");
 await page.evaluate(()=>{const rows=JSON.parse(localStorage.getItem("tractorvs-farm-accounts-v1")).filter(r=>r.id!=="old");localStorage.setItem("tractorvs-farm-accounts-v1",JSON.stringify(rows));window.dispatchEvent(new Event("tractorvs-farm-records-changed"))});
 await expect(root.locator("[data-account-year]")).toHaveValue("2025");await expect(root.locator("[data-account-csv]")).toBeDisabled();await expect(root.locator("[data-account-list]")).not.toContainText("New");
});

test("field and planner filters never widen when the final matching record or machine disappears",async({page})=>{
 await page.goto("/tr/field-lab/");
 await page.evaluate(()=>{
  localStorage.setItem("tractorvs-machinery-v1",JSON.stringify([{id:"old-machine",name:"Old machine",meter:1,target:null}]));
  localStorage.setItem("tractorvs-field-log-v1",JSON.stringify([{id:"old",machineId:"old-machine",date:"2025-01-01",kind:"seed",area:2,fuel:10,hours:1},{id:"new",date:"2026-01-01",kind:"seed",area:4,fuel:40,hours:2}]));
  localStorage.setItem("tractorvs-farm-planner-v1",JSON.stringify([{id:"old",machineId:"old-machine",due:"2025-01-01",kind:"maintenance",title:"Old task",done:false},{id:"new",due:"2026-01-01",kind:"task",title:"New task",done:false}]));
 });await page.reload();
 const log=page.locator("#field-log"),planner=page.locator("#farm-planner");
 await log.locator("[data-log-year]").selectOption("2025");await log.locator("[data-log-machine-filter]").selectOption("id:old-machine");
 await log.locator("[data-card-kind]").selectOption("seed");await expect(log.locator("[data-card-download]")).toBeEnabled();
 await planner.locator("[data-planner-year]").selectOption("2025");await planner.locator("[data-planner-machine]").selectOption("id:old-machine");
 await page.evaluate(()=>{
  for(const key of ["tractorvs-machinery-v1","tractorvs-field-log-v1","tractorvs-farm-planner-v1"]){const rows=JSON.parse(localStorage.getItem(key));localStorage.setItem(key,JSON.stringify(rows.filter(r=>r.id==="new")));window.dispatchEvent(new StorageEvent("storage",{key}))}
 });
 await expect(log.locator("[data-log-year]")).toHaveValue("2025");
 await expect(log.locator("[data-log-machine-filter]")).toHaveValue("id:old-machine");
 await expect(log.locator("[data-log-export]")).toBeDisabled();await expect(log.locator("[data-card-download]")).toBeDisabled();
 await expect(planner.locator("[data-planner-year]")).toHaveValue("2025");
 await expect(planner.locator("[data-planner-machine]")).toHaveValue("id:old-machine");
 await expect(planner.locator("[data-planner-list]")).not.toContainText("New task");
 await log.locator("[data-log-year]").selectOption("");await log.locator("[data-log-machine-filter]").selectOption("");await expect(log.locator("[data-log-export]")).toBeEnabled();
});
test("machine editing cannot silently replace an unsaved edit",async({page})=>{
 await page.goto("/tr/field-lab/#machinery");
 await page.evaluate(()=>localStorage.setItem("tractorvs-machinery-v1",JSON.stringify([{id:"a",name:"Machine A",meter:100,target:null},{id:"b",name:"Machine B",meter:200,target:null}])));
 await page.reload();
 const root=page.locator("#machinery"),form=root.locator("form"),list=root.locator("[data-machinery-list]");
 await list.getByRole("button",{name:"Sayaçları güncelle Machine A",exact:true}).click();
 await form.locator("[name=meter]").fill("123");
 await expect(list.getByRole("button",{name:"Sayaçları güncelle Machine B",exact:true})).toBeDisabled();
 await expect(list.getByRole("button",{name:"Sil Machine A",exact:true})).toBeDisabled();
 await form.locator("button[type=submit]").click();
 await expect(list.getByRole("button",{name:"Sayaçları güncelle Machine B",exact:true})).toBeEnabled();
 const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs-machinery-v1")));
 expect(rows.map(r=>r.meter)).toEqual([123,200]);
});
