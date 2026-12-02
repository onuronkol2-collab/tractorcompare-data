import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>localStorage.setItem("tractorvs_analytics_choice_v3","rejected"));
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("four estimate examples and user scenarios retain original calculations, reset and export",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-estimates");
 const cases=[["irrigation",{area:2,depth:10,efficiency:80},100,["250","200"],["200","200"]],["pricing",{hours:5,hourly:100,other:100,markup:20},10,["600","720","144"],["600","660","132"]],["energy",{power:50,hours:4,load:50},75,["100","25"],["150","37,5"]],["emissions",{litres:100,factor:2},80,["200","0,2"],["160","0,16"]]];
 for(const [kind,fields,alternative,baseline,compared] of cases){
  const section=page.locator("#estimate-"+kind),form=section.locator("form"),result=form.locator("[data-estimate-scenario-results]");
  await expect(section.locator(".project-example summary")).toBeVisible();
  await expect(form.locator("[data-estimate-scenario]")).toHaveValue("");
  for(const [key,value] of Object.entries(fields))await form.locator('[name="'+key+'"]').fill(String(value));
  await form.locator("[data-estimate-scenario]").fill(String(alternative));await form.locator('button[type="submit"]').click();
  await expect(form.locator("[data-estimate-result]")).toHaveText(baseline);await expect(result).toBeVisible();
  await expect(result.locator('[data-estimate-scenario-result^="compared:"]')).toHaveText(compared);
  const pending=page.waitForEvent("download");await form.locator("[data-estimate-download]").click();const report=await readFile(await (await pending).path(),"utf8");
  expect(report).toContain("Fark (alternatif − ilk senaryo)");
  await form.locator("[data-estimate-scenario]").fill("");await expect(result).toBeHidden();
  await form.locator('button[type="submit"]').click();await expect(result).toBeHidden();await expect(form.locator("[data-estimate-result]")).toHaveText(baseline);
 }
});
test("price quantity scenario and report use exactly the same observation context",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#price-observations");
 const form=page.locator("#price-observations form");
 for(const [name,value] of Object.entries({item:"QA wheat",market:"QA market",currency:"TRY",unit:"kg",firstDate:"2026-01-01",lastDate:"2026-01-03",firstPrice:"10",lastPrice:"12",quantity:"500"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();
 await expect(form.locator("[data-price-days]")).toHaveText("2");await expect(form.locator('[data-price-impact-value="difference"]')).toHaveText("1.000");
 await form.locator("[data-project-report-preview] summary").click();
 await expect(form.locator("[data-project-report-text]")).toHaveValue(/Toplam fark: 1\.000/);
 await form.locator("[name=quantity]").fill("");await expect(form.locator("[data-price-impact]")).toBeHidden();await expect(form.locator("[data-price-download]")).toBeDisabled();
 await form.locator('button[type="submit"]').click();await expect(form.locator("[data-price-days]")).toHaveText("2");await expect(form.locator("[data-price-impact]")).toBeHidden();
});
test("request and service forms include optional user inputs without auto publishing",async({page})=>{
 await page.goto("/tr/articles/#farm-request");
 const root=page.locator("#farm-request"),form=root.locator("form"),guide=root.locator("[data-request-guidance]");
 const original=await guide.textContent();await form.locator("[name=kind]").selectOption("rental");await expect(guide).not.toHaveText(original);
 for(const [name,value] of Object.entries({item:"QA item",requirements:"QA requirement",timing:"QA timing",included:"QA operator",questions:"QA conditions"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();
 await expect(root.locator("[data-request-output]")).toHaveValue(/QA timing/);
 await expect(root.locator("[data-request-output]")).toHaveValue(/QA conditions/);
 const service=page.locator("#service-notes form");
 for(const [name,value] of Object.entries({model:"QA model",when:"QA date",observation:"QA observation",frequency:"QA frequency",recentWork:"QA maintenance",meter:"123.5"}))await service.locator('[name="'+name+'"]').fill(value);
 await service.locator('button[type="submit"]').click();
 const output=page.locator("[data-service-output]");await expect(output).toHaveValue(/123\.5/);await expect(output).toHaveValue(/QA maintenance/);
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("QA maintenance");
 await service.locator("[name=meter]").fill("124");await expect(output).toHaveValue("");
});
test("monthly farm summary and backup counts use stored records without mutating them",async({page})=>{
 const data={"tractorvs-farm-accounts-v1":[{id:"cash-a",type:"cash",date:"2026-12-01",label:"QA income",kind:"income",currency:"TRY",amount:1000},{id:"cash-b",type:"cash",date:"2026-11-01",label:"QA old",kind:"expense",currency:"TRY",amount:200},{id:"harvest",type:"harvest",date:"2026-12-01",label:"QA crop",area:2,kg:1000}],"tractorvs-farm-planner-v1":[{id:"overdue",kind:"task",title:"QA overdue",due:"1900-01-01",done:false}],"tractorvs-machinery-v1":[{id:"service",name:"QA due machine",meter:120,target:100}]};
 await page.addInitScript(data=>{for(const [key,rows] of Object.entries(data))if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(rows))},data);
 await page.goto("/tr/field-lab/");
 const overview=page.locator("#farm-overview");
 await expect(overview.locator('[data-farm-actions="overdue"]')).toContainText("QA overdue");
 await expect(overview.locator('[data-farm-actions="service"]')).toContainText("QA due machine");
 const accounts=page.locator("#farm-accounts"),monthly=accounts.locator("[data-account-monthly]");
 await accounts.locator("[data-account-month]").selectOption("12");await monthly.locator("summary").click();
 await expect(monthly.locator("[data-monthly-cash-body] tr")).toHaveCount(1);
 await expect(monthly.locator("[data-monthly-harvest-body]")).toContainText("QA crop");
 const pending=page.waitForEvent("download");await monthly.locator("[data-account-monthly-export]").click();const csv=await readFile(await (await pending).path(),"utf8");expect(csv).toContain("2026-12");expect(csv).not.toContain("2026-11");
 const backup=page.locator("#farm-backup");await expect(backup.locator('[data-backup-local-count="accounts"]')).toHaveText("3");
 await expect(backup.locator('[data-backup-file-count="accounts"]')).toHaveText("—");
 const saved=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,JSON.parse(localStorage.getItem(key))])),Object.keys(data));
 expect(saved).toEqual(data);
});
test("ownership finance adds full-term and horizon crossing values without known resale assumptions",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-plan");
 const form=page.locator('form[data-planning="investment"]');
 for(const [name,value] of Object.entries({price:"100000",down:"20000",annualRate:"0",termMonths:"24",annualHours:"400",annualHectares:"100",fuelPerHour:"8",fuelPrice:"2",maintenancePerHour:"4",otherPerHour:"5",annualFixed:"1000",rentalPerHour:"75",resale1:"80000",resale3:"70000",resale5:"60000"}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('button[type="submit"]').click();
 await expect(form.locator('[data-finance-value="principal"]')).toHaveText("80.000");
 await expect(form.locator('[data-finance-value="interest"]')).toHaveText("0");
 await expect(form.locator('[data-finance-value="annualFuel"]')).toHaveText("6.400");
 await expect(form.locator('[data-finance-value="yearOneTotal"]')).toHaveText("71.000");
 await expect(form.locator('[data-year="1"] [data-rental-crossing]')).not.toHaveText("Bilgi yok");
 await expect(form.locator('[data-year="10"] [data-rental-crossing]')).toHaveText("Bilgi yok");
 await expect(form.locator("[data-project-report-preview]")).toBeVisible();
});

test("equivalent work cost breakdown matches the central scenario and report",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-alternatives");
 const root=page.locator("[data-ownership-alternatives]"),form=root.locator("form");
 const fields={years:5,annualWorkload:100,"left.purchase":60000,"left.resale":35000,"left.annualFixed":3000,"left.annualHours":400,"left.fuelPerHour":8,"left.fuelPrice":1,"left.otherPerHour":10,"right.purchase":80000,"right.resale":45000,"right.annualFixed":3000,"right.annualHours":300,"right.fuelPerHour":10,"right.fuelPrice":1,"right.otherPerHour":10};
 for(const [key,value] of Object.entries(fields))await form.locator('[data-alt-input="'+key+'"]').fill(String(value));
 await form.locator('[data-alt-input="sameWork"]').check();await form.locator('button[type="submit"]').click();
 await expect(root.locator('[data-alt-breakdown-cell="annualTotal:left"]')).toHaveText("15.200");
 await expect(root.locator('[data-alt-breakdown-cell="annualTotal:right"]')).toHaveText("16.000");
 await expect(root.locator('[data-alt-breakdown-cell="periodTotal:difference"]')).toHaveText("4.000");
 const preview=root.locator("[data-project-report-preview]");await preview.locator("summary").click();
 await expect(preview.locator("textarea")).toHaveValue(/4\.000/);
 await form.locator('[data-alt-input="right.purchase"]').fill("81000");
 await expect(root.locator("[data-alt-results]")).toBeHidden();
});
