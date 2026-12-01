import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.addInitScript(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("offline clipboard")}}})});
});
test("request drafts use selected categories and clear when edited",async({page})=>{
 await page.goto("/tr/articles/#farm-request");
 const root=page.locator("#farm-request"),form=root.locator("form"),out=root.locator("[data-request-output]");
 await expect(form.locator("fieldset")).toBeEnabled();
 await expect(form.locator("[name=kind] option")).toHaveCount(14);
 await form.locator("[name=kind]").selectOption("transport");
 await form.locator("[name=item]").fill("Synthetic tractor");
 await form.locator("[name=requirements]").fill("Synthetic requirements");
 await form.locator("button[type=submit]").click();
 await expect(out).toHaveValue(/Nakliye sorgusu/);
 await expect(out).toHaveValue(/Synthetic requirements/);
 const pending=page.waitForEvent("download");await root.locator("[data-request-download]").click();
 const exported=await readFile(await (await pending).path(),"utf8");expect(exported).toContain("Synthetic requirements");expect(exported).toContain("Nakliye sorgusu");
 await root.locator("[data-request-copy]").click();
 await expect(root.locator("[data-request-status]")).toContainText("elle kopyala");
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("Synthetic requirements");
 await form.locator("[name=requirements]").fill("Changed");
 await expect(out).toHaveValue("");
 await expect(root.locator("[data-request-copy]")).toBeDisabled();await expect(root.locator("[data-request-download]")).toBeDisabled();
 await form.locator("button[type=submit]").click();await expect(out).toHaveValue(/Changed/);
 await form.locator("button[type=reset]").click();await expect(out).toHaveValue("");await expect(root.locator("[data-request-download]")).toBeDisabled();
});
test("catalog atlas and request form appear in all locales",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/articles/");
  await expect(page.locator("#catalog-atlas")).toBeVisible();
  await expect(page.locator("#farm-request form fieldset")).toBeEnabled();
  await expect(page.locator('#catalog-atlas a[href="'+prefix+'/tractors/"]')).toHaveCount(1);
 }
});

test("atlas filters retain full export and scope the filtered export",async({page})=>{
 await page.goto("/tr/articles/#catalog-atlas");
 const root=page.locator("#catalog-atlas"),group=root.locator("[data-atlas-group-filter]");
 if(await group.count()===0){await expect(root.locator("[data-atlas-export]")).toHaveCount(0);return}
 await group.selectOption("market");
 await expect(root.locator('[data-atlas-section="year"]')).toBeHidden();
 const pending=page.waitForEvent("download");await root.locator("[data-atlas-filtered-export]").click();
 const csv=await readFile(await (await pending).path(),"utf8");
 const lines=csv.trim().split("\r\n");expect(lines.length).toBeGreaterThan(1);expect(lines.slice(1).every(line=>line.startsWith("market,"))).toBe(true);
 await root.locator("[data-atlas-query]").fill("unlikely-unmatched-88222883");
 await expect(root.locator("[data-atlas-filtered-export]")).toBeDisabled();await expect(root.locator("[data-atlas-export]")).toBeEnabled();
});
