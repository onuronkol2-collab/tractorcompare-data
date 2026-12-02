import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.addInitScript(()=>{try{localStorage.setItem("tractorvs_analytics_choice_v3","rejected")}catch{};Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("offline clipboard")}}})});
});
test("private service report does not persist, upload or keep stale output",async({page})=>{
 await page.goto("/tr/articles/#service-notes");
 const root=page.locator("#service-notes"),form=root.locator("form"),out=root.locator("[data-service-output]");
 await expect(form.locator("fieldset")).toBeEnabled();
 await form.locator("[name=model]").fill("Synthetic tractor");
 await form.locator("[name=kind]").selectOption("start");
 await form.locator("[name=when]").fill("Synthetic cold morning");
 await form.locator("[name=observation]").fill("Synthetic observation");
 await form.locator("button[type=submit]").click();
 await expect(out).toHaveValue(/Synthetic observation/);
 const pending=page.waitForEvent("download");await root.locator("[data-service-download]").click();
 const report=await readFile(await (await pending).path(),"utf8");expect(report).toContain("Synthetic observation");expect(report).toContain("bu bir teşhis değildir");
 await root.locator("[data-service-copy]").click();
 await expect(root.locator("[data-service-status]")).toContainText("elle kopyala");
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("Synthetic observation");
 expect(page.url()).not.toContain("Synthetic");
 await form.locator("[name=observation]").fill("Changed");
 await expect(out).toHaveValue("");
 await expect(root.locator("[data-service-copy]")).toBeDisabled();await expect(root.locator("[data-service-download]")).toBeDisabled();
 await page.reload();
 await expect(out).toHaveValue("");
});
test("localized article pages include source network and service draft",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/articles/#technical-source-network");
  const root=page.locator("#technical-source-network");
  await expect(root).toBeVisible();
  await expect(root.locator("[data-service-form] fieldset")).toBeEnabled();
  await expect(root.locator('a[href="'+prefix+'/forum/"]')).toHaveCount(1);
  const links=await root.locator(".source-table a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
  for(const href of links){expect(href.startsWith(prefix+"/tractors/")).toBeTruthy();expect(href.endsWith("#model-source-index-title")).toBeTruthy()}
 }
});

test("source domain filtering and CSV keep the selected public records",async({page})=>{
 await page.goto("/tr/articles/#technical-source-network");
 const root=page.locator("#technical-source-network"),input=root.locator("[data-network-query]");
 if(!await input.count())return;
 const domain=await root.locator("[data-network-domain]").first().getAttribute("data-network-domain");
 await input.fill(domain);const filtered=root.locator("[data-network-filtered-export]");
 await expect(filtered).toBeEnabled();const pending=page.waitForEvent("download");await filtered.click();
 const csv=await readFile(await (await pending).path(),"utf8");expect(csv).toContain(domain);
 await input.fill("unlikely-source-domain-782221.example");await expect(filtered).toBeDisabled();await expect(root.locator("[data-network-export]")).toBeEnabled();
});
