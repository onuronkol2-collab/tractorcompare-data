import {test,expect} from "@playwright/test";
test.beforeEach(async({page})=>{await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort())});
test("learning checklist and model answer search",async({page})=>{
 await page.goto("/tr/articles/#knowledge-path");
 const root=page.locator("#knowledge-path"),input=root.locator("[data-knowledge-query]"),checks=root.locator("[data-learning-read]");
 await expect(input).toBeEnabled();await expect(checks).toHaveCount(5);
 await checks.first().check();await expect(root.locator("[data-learning-progress]")).toContainText("1 / 5");
 const rows=await root.evaluate(el=>JSON.parse(el.dataset.models));
 if(rows.length){await input.fill(rows[0].slug);await expect(root.locator('[data-knowledge-results] a[href="/tr/tractors/'+rows[0].slug+'/#model-answers-heading"]')).toHaveCount(1)}
 await input.fill("unlikely-nonexistent-12345678");await expect(root.locator("[data-knowledge-results] li")).toHaveCount(0);
});
test("localized educational and test reference sections",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/articles/");
  await expect(page.locator("#knowledge-path")).toBeVisible();
  await expect(page.locator("#test-references")).toBeVisible();
  const hrefs=await page.locator("#test-references td a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
  for(const href of hrefs)expect(href.startsWith(prefix+"/tractors/")).toBeTruthy();
 }
});

test("documented answer search commits IME text once and supports additional result pages",async({page})=>{
 await page.goto("/tr/articles/#knowledge-path");
 const root=page.locator("#knowledge-path"),input=root.locator("[data-knowledge-query]"),list=root.locator("[data-knowledge-results]"),status=root.locator("[data-knowledge-status]");
 await expect(input).toBeEnabled();const rows=await root.evaluate(el=>JSON.parse(el.dataset.models));
 if(!rows.length)return;
 await input.fill(rows[0].slug);const first=await status.textContent();
 await input.evaluate(el=>{el.dispatchEvent(new CompositionEvent("compositionstart"));el.value="unlikely-nonexistent-12345678";el.dispatchEvent(new InputEvent("input",{isComposing:true,bubbles:true}))});
 await expect(status).toHaveText(first);
 await input.evaluate(el=>el.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true})));
 await expect(list.locator("li")).toHaveCount(0);
 const term=rows.find(r=>r.brand)?.brand;
 if(term){await input.fill(term);const before=await list.locator("a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));const next=root.locator("[data-knowledge-next]");if(await next.isVisible()&&await next.isEnabled()){await next.click();const after=await list.locator("a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));expect(after.length).toBeGreaterThan(0);expect(after.some(h=>before.includes(h))).toBe(false)}}
});
