import {readFile} from "node:fs/promises";
import {test,expect} from "@playwright/test";
test("public model citations and PNG export use selected catalog record",async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.addInitScript(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("offline clipboard")}}})});
 await page.goto("/tr/articles/#model-citation-heading");
 const root=page.locator("[data-model-citation]"),select=root.locator("[data-citation-select]");
 await expect(root).toBeVisible();await expect(root.locator("[data-citation-card]")).toBeDisabled();
 if(await select.locator("option").count()===1){
  await expect(root.locator("[data-citation-empty]")).toBeVisible();await expect(select).toBeDisabled();
  // The offline build intentionally has no published models. Supply one explicitly synthetic DOM option only in this browser test, never in production.
  await select.evaluate(el=>{el.add(new Option("Synthetic QA model","/tr/tractors/synthetic-qa-model/"));el.disabled=false});
 }
 await select.selectOption({index:1});
 const path=await select.inputValue(),canonical="https://tractorvs.com"+path;
 await root.locator('[data-citation-kind="html"]').click();
 const html=await root.locator("[data-citation-value]").inputValue();expect(html).toContain('<a href="'+canonical+'">');expect(html).not.toContain("<script");
 const pending=page.waitForEvent("download");await root.locator("[data-citation-card]").click();
 const download=await pending;expect(download.suggestedFilename()).toBe("tractorvs-model-source.png");
 const bytes=await readFile(await download.path());expect(bytes.subarray(0,8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));
 await root.locator('[data-citation-kind="text"]').click();
 expect(await root.locator("[data-citation-value]").inputValue()).toContain(canonical);
 await select.selectOption("");await expect(root.locator("[data-citation-card]")).toBeDisabled();await expect(root.locator("[data-citation-value]")).toHaveValue("");
});

test("citation search preserves exact selected identity and clears stale exports",async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.goto("/tr/articles/#model-citation-heading");
 const root=page.locator("[data-model-citation]"),search=root.locator("[data-citation-search]"),select=root.locator("[data-citation-select]");
 const options=await select.locator("option").evaluateAll(nodes=>nodes.slice(1).map(o=>({path:o.value,brand:o.dataset.brand})));
 if(!options.length){await expect(search).toBeDisabled();return}
 await select.selectOption(options[0].path);
 const slug=options[0].path.split("/").filter(Boolean).at(-1);
 await search.fill(slug);await expect(select).toHaveValue(options[0].path);
 await expect(root.locator("[data-citation-card]")).toBeEnabled();
 await search.evaluate(el=>{el.dispatchEvent(new CompositionEvent("compositionstart"));el.value="no-match-1234567890";el.dispatchEvent(new InputEvent("input",{isComposing:true,bubbles:true}))});
 await expect(select).toHaveValue(options[0].path);
 await search.evaluate(el=>el.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true})));
 await expect(select).toBeDisabled();await expect(root.locator("[data-citation-card]")).toBeDisabled();await expect(root.locator("[data-citation-value]")).toHaveValue("");
 await search.fill("");await expect(select.locator("option")).toHaveCount(options.length+1);await expect(select).toHaveValue("");
});
