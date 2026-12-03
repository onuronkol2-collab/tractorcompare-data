import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>localStorage.setItem("tractorvs_analytics_choice_v3","rejected"));
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
const download=async(page,button)=>{const pending=page.waitForEvent("download");await button.click();return readFile(await (await pending).path(),"utf8")};
test("linked machine context, planned hours, monthly field analysis and task export preserve local records",async({page})=>{
 const data={"tractorvs-machinery-v1":[{id:"machine-a",name:"QA machine A",meter:100,target:150},{id:"machine-b",name:"QA machine B",meter:200,target:null}],"tractorvs-field-log-v1":[{id:"job-a",date:"2026-11-01",kind:"plough",area:2,fuel:12,hours:3,machineId:"machine-a"},{id:"job-b",date:"2026-11-02",kind:"plough",area:4,fuel:8,hours:1,machineId:"machine-a"},{id:"job-c",date:"2026-12-01",kind:"seed",area:1,fuel:1,hours:1,machineId:"machine-b"}],"tractorvs-farm-planner-v1":[{id:"task-a",kind:"maintenance",title:"QA service A",due:"2026-12-10",done:false,machineId:"machine-a"},{id:"task-b",kind:"maintenance",title:"QA service B",due:"2026-12-11",done:false,machineId:"machine-b"},{id:"task-c",kind:"task",title:"QA completed",due:"2026-12-01",done:true,machineId:"machine-a"}]};
 await page.addInitScript(data=>{for(const [key,rows] of Object.entries(data))if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(rows))},data);
 await page.goto("/tr/field-lab/#machine-context");
 const context=page.locator("#machine-context"),select=context.locator("[data-machine-context-select]"),hours=context.locator("[data-machine-plan-hours]");
 await select.selectOption("machine-a");
 const value=key=>context.locator('[data-machine-context-value="'+key+'"]');
 await expect(value("count")).toHaveText("2");await expect(value("hours")).toHaveText("4");await expect(value("maintenance")).toHaveText("1");await expect(value("next")).toContainText("QA service A");
 await hours.fill("60");await expect(value("projectedMeter")).toHaveText("160");await expect(value("remainingAfter")).toHaveText("-10");
 await select.selectOption("machine-b");await expect(hours).toHaveValue("");await hours.fill("10");await expect(value("remainingAfter")).toHaveText("—");
 const field=page.locator("#field-log"),monthly=field.locator("[data-field-monthly]");
 await field.locator("[data-log-machine-filter]").selectOption("id:machine-a");
 await monthly.locator("summary").click();await expect(monthly.locator("tbody tr")).toHaveCount(1);
 const csv=await download(page,monthly.locator("[data-field-monthly-export]"));expect(csv).toContain("2026-11");expect(csv).not.toContain("2026-12");
 const planner=page.locator("#farm-planner");await planner.locator("[data-planner-machine]").selectOption("id:machine-a");await planner.locator("[data-planner-state]").selectOption("open");
 const tasks=await download(page,planner.locator("[data-planner-export]"));expect(tasks).toContain("QA service A");expect(tasks).not.toContain("QA service B");expect(tasks).not.toContain("QA completed");expect(tasks).not.toContain("machine-a");
 const stored=await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),Object.keys(data));expect(stored).toEqual(data);
 await page.evaluate(()=>{localStorage.setItem("tractorvs-farm-planner-v1","{");window.dispatchEvent(new StorageEvent("storage",{key:"tractorvs-farm-planner-v1"}))});
 await expect(value("maintenance")).toHaveText("Kayıtlara erişilemiyor");await expect(value("count")).toHaveText("1");await expect(planner.locator("[data-planner-export]")).toBeDisabled();
});
test("brand coverage disclosure, filter and export reconcile with visible catalogue group",async({page})=>{
 await page.goto("/tr/articles/#atlas-brands");
 const panel=page.locator("#atlas-brands"),query=panel.locator("[data-atlas-brand-query]");
 await expect(panel).toHaveJSProperty("open",true);
 if(await panel.locator("[data-atlas-brand]").count()===0){await expect(query).toHaveCount(0);await expect(panel.locator("[data-atlas-brand-export]")).toHaveCount(0);await expect(panel.locator("p").last()).toBeVisible();return}
 await expect(query).toBeEnabled();
 const rows=panel.locator("[data-atlas-brand]"),brand=await rows.evaluateAll(nodes=>nodes.find(el=>el.dataset.atlasBrand)?.dataset.atlasBrand);
 expect(brand).toBeTruthy();await query.fill(brand);
 const visible=panel.locator("[data-atlas-brand]:visible");expect(await visible.count()).toBeGreaterThan(0);
 const csv=await download(page,panel.locator("[data-atlas-brand-export]"));expect(csv).toContain("unambiguous_engine_label");
 await query.fill("zzzz-nonexistent-qa");await expect(visible).toHaveCount(0);await expect(panel.locator("[data-atlas-brand-export]")).toBeDisabled();
 await panel.locator("[data-atlas-brand-clear]").click();await expect(query).toHaveValue("");expect(await visible.count()).toBeGreaterThan(0);
});
test("source filter uses only indexed answer evidence and learning next focuses a real guide",async({page})=>{
 await page.goto("/tr/articles/#knowledge-path");
 const root=page.locator("#knowledge-path"),source=root.locator("[data-knowledge-source]"),query=root.locator("[data-knowledge-query]");
 await expect(source).toBeEnabled();
 const index=JSON.parse(await root.getAttribute("data-models"));const independent=index.filter(r=>r.sources?.independent>0);
 await source.selectOption("independent");const links=root.locator("[data-knowledge-results] a");
 await expect(links).toHaveCount(Math.min(20,independent.length));
 for(const href of await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href"))))expect(independent.some(row=>href.endsWith("/"+row.slug+"/#model-answers-heading"))).toBeTruthy();
 await root.locator("[data-project-filter-reset]").click();await expect(query).toHaveValue("");await expect(source).toHaveValue("");
 const lessons=root.locator("[data-learning-read]");if(await lessons.count()){await root.locator("[data-learning-next]").click();await expect(lessons.first().locator("xpath=ancestor::li[1]").locator("h4 a")).toBeFocused();for(const item of await lessons.all())await item.check();await expect(root.locator("[data-learning-next]")).toBeDisabled()}
});
test("partial budget targets reconcile and reset with the report",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-partial-budget");
 const root=page.locator("#farm-partial-budget"),form=root.locator("form");
 for(const [key,value] of Object.entries({addedReturns:2000,reducedCosts:3000,addedCosts:4000,reducedReturns:500}))await form.locator('[name="'+key+'"]').fill(String(value));
 await form.locator('button[type="submit"]').click();await expect(root.locator('[data-budget-target="minAddedReturns"]')).toHaveText("1.500");
 await expect(root.locator('[data-budget-target="minReducedCosts"]')).toHaveText("2.500");await expect(root.locator('[data-budget-target="maxAddedCosts"]')).toHaveText("4.500");
 const report=await download(page,root.locator("[data-budget-download]"));expect(report).toContain("4.500");
 await form.locator('[name="addedCosts"]').fill("5000");await expect(root.locator("[data-budget-targets]")).toBeHidden();await expect(root.locator("[data-budget-download]")).toBeDisabled();
});
test("numeric equipment coverage filtered export and aggregate counts reconcile",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#equipment-reference");
 const root=page.locator("#equipment-reference"),scope=root.locator("[data-coverage-search]"),query=scope.locator("[data-project-query]");
 if(await scope.count()===0){await expect(root.locator("[data-coverage-export]")).toHaveCount(0);await expect(root.locator("[data-equipment-example]")).toHaveCount(3);return}
 await expect(query).toBeEnabled();
 const brand=await scope.locator("[data-coverage-brand]").first().getAttribute("data-coverage-brand");expect(brand).toBeTruthy();
 await query.fill(brand);const visible=scope.locator("[data-coverage-brand]:visible");expect(await visible.count()).toBeGreaterThan(0);
 for(const [key,attribute] of [["pto","data-coverage-pto"],["flow","data-coverage-flow"],["lift","data-coverage-lift"],["allThree","data-coverage-all-three"]]){
  const sum=await visible.evaluateAll((nodes,attribute)=>nodes.reduce((n,el)=>n+Number(el.getAttribute(attribute)),0),attribute);
  await expect(scope.locator('[data-numeric-total="'+key+'"]')).toHaveText(new Intl.NumberFormat("tr").format(sum));
 }
 const csv=await download(page,scope.locator("[data-coverage-filtered-export]"));expect(csv).toContain("numeric_pto,numeric_flow,numeric_lift,all_three_categories");
});

for(const lang of ["tr","de","ja"])test("expanded machine, brand and budget controls fit narrow screens in representative locales: "+lang,async({page})=>{
 test.setTimeout(180000);await page.setViewportSize({width:320,height:800});
 await page.addInitScript(()=>{if(localStorage.getItem("tractorvs-machinery-v1")===null)localStorage.setItem("tractorvs-machinery-v1",JSON.stringify([{id:"mobile-qa",name:"QA machine",meter:100,target:150}]))});
 const fits=async(locator,context)=>{
  const failed=await locator.evaluateAll(nodes=>nodes.flatMap(el=>{
   const b=el.getBoundingClientRect(),viewport=document.documentElement.clientWidth;
   if(!(b.width>0&&b.height>0&&(b.left<-1||b.right>viewport+1)))return [];
   const parent=el.parentElement?.getBoundingClientRect();
   const style=getComputedStyle(el);
   return [{tag:el.tagName,id:el.id||el.getAttribute("name")||"",attributes:[...el.attributes].map(a=>a.name).filter(n=>n.startsWith("data-")&&!n.startsWith("data-astro-")),left:Math.round(b.left),right:Math.round(b.right),width:Math.round(b.width),parentWidth:Math.round(parent?.width??0),viewport,display:style.display,scrollX:window.scrollX}];
  }));
  expect(failed,context).toEqual([]);
 };
 {
  await page.goto("/"+lang+"/field-lab/#machine-context");
  const machine=page.locator("#machine-context");await machine.locator("[data-machine-context-select]").selectOption("mobile-qa");await machine.locator("[data-machine-plan-hours]").fill("60");
  await expect(machine.locator("[data-machine-context-result]")).toBeVisible();
  await fits(machine.locator("select,input,dl > div,a"),lang+" machine controls");
  await page.goto("/"+lang+"/articles/#atlas-brands");
  const atlas=page.locator("#atlas-brands");await expect(atlas).toHaveJSProperty("open",true);
  await fits(atlas.locator("summary,input,button,.atlas-scroll"),lang+" atlas controls");
  await page.goto("/"+lang+"/guides/farm-cost-calculator/#farm-partial-budget");
  const budget=page.locator("#farm-partial-budget");
  const documentFits=async(phase)=>{
   const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,scrollX:window.scrollX,headings:[...document.querySelectorAll(".cost-page h2,.cost-page h3")].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>({text:el.textContent,client:el.clientWidth,scroll:el.scrollWidth}))}));
   expect(geometry.scrollWidth,lang+" "+phase+" page overflow: "+JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.width+1);
   expect(Math.abs(geometry.scrollX),lang+" "+phase+" horizontal document offset").toBeLessThanOrEqual(1);
   expect(geometry.headings,lang+" "+phase+" overflowing tool headings").toEqual([]);
  };
  await documentFits("before calculation");
  for(const [key,value] of Object.entries({addedReturns:2000,reducedCosts:3000,addedCosts:4000,reducedReturns:500}))await budget.locator('[name="'+key+'"]').fill(String(value));
  await budget.locator('button[type="submit"]').click();await expect(budget.locator("[data-budget-targets]")).toBeVisible();
  await fits(budget,lang+" budget section");
  await fits(budget.locator("input,button:visible,[data-budget-targets],[data-budget-actions],[data-budget-targets] dl,[data-budget-targets] dl > div"),lang+" budget controls and calculated targets");
  await documentFits("after calculation");
  if(lang==="de"){
   // Real CI trace: the maintenance heading overflowed with a wide fallback font.
   const fallback=await page.addStyleTag({content:"body{font-family:system-ui}"});
   await documentFits("system fallback font");
   await fallback.evaluate(el=>el.remove());
  }
 }
});

/** Keep the deployed #924 finder layout and all four new additive destinations
 * usable through the same directory and locale-state policy. No model fixtures
 * or private-record values are required for this navigation acceptance. */
test("new project targets integrate into the existing finder without replacing its three sections",async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize({width:360,height:800});
 for(const prefix of ["","/tr","/zh","/hi","/pt-br","/fr","/de","/ru","/ja","/es"]){
  await page.goto(prefix+"/explore/");
  await expect(page.locator(".finder-group:visible")).toHaveCount(3);
  const query=page.locator("#finder-query");
  await expect(query).toBeVisible();
  const existing=page.locator('.finder-group a[href="'+prefix+'/guides/farm-cost-calculator/#farm-cost-form"]');
  await expect(existing).toHaveCount(1);
  const targets=[["/articles/#atlas-brands","#atlas-brands"],["/field-lab/#machine-context","#machine-context"],["/guides/farm-cost-calculator/#purchase-quote-comparison","#purchase-quote-comparison"],["/guides/choosing-a-tractor/#guide-buyer-journey","#guide-buyer-journey"]];
  await Promise.all(targets.map(([path])=>expect(page.locator('.finder-group a[href="'+prefix+path+'"]')).toHaveCount(1)));
  const link=page.locator('.finder-group a[href="'+prefix+targets[1][0]+'"]');
  // These additive destinations are in a collapsed native details group.
  // innerText is rendering-dependent here; use the actual DOM label, then
  // require the real search to reveal the destination (not a forced open).
  const more=link.locator("xpath=ancestor::details[1]");
  await expect(more).toHaveJSProperty("open",false);
  await expect(link).toBeHidden();
  const label=(await link.textContent())?.trim() ?? "";
  expect(label, prefix+" machine context search label").not.toBe("");
  expect(label.length).toBeLessThanOrEqual(100);
  await query.fill(label);
  await expect(query).toHaveValue(label);
  await expect(more).toHaveJSProperty("open",true);
  await expect(link).toBeVisible();
  const fit=await page.evaluate(()=>{const x=document.querySelector(".wayfinding-find"),a=x?.querySelector("strong"),b=x?.querySelector("span");if(!a||!b)return false;const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();const overlap=ra.width>0&&rb.width>0&&ra.left<rb.right-.5&&rb.left<ra.right-.5&&ra.top<rb.bottom-.5&&rb.top<ra.bottom-.5;return !overlap&&document.documentElement.scrollWidth<=document.documentElement.clientWidth+1});
  expect(fit).toBe(true);
  await link.click();
  await expect(page.locator(targets[1][1])).toBeVisible();
  await expect(page).toHaveURL(new RegExp("#machine-context$"));
 }
});
