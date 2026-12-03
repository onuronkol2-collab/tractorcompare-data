import {test,expect} from "@playwright/test";
test("device research keeps a favorite across locales, saves comparison and clears records",async({page})=>{
 await page.goto("/tr/tractors/",{waitUntil:"domcontentloaded"});
 const cards=page.locator(".tractor-card");
 test.skip((await cards.count())<2,"Offline build lacks two published models.");
 const first=cards.first(),model=await first.locator("[data-price-for]").getAttribute("data-price-for");
 const detail=await first.locator(".tractor-card-main").getAttribute("href");
 await page.goto(detail,{waitUntil:"domcontentloaded"});
 const favorite=page.locator("[data-research-favorite]");
 await expect(favorite).toBeVisible();
 const history=page.locator("[data-research-history]");
 await expect(history).not.toBeChecked();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs_research_v1")||"{}").recent||[])).toEqual([]);
 await history.check();
 await favorite.click();await expect(favorite).toHaveAttribute("aria-pressed","true");
 await page.reload({waitUntil:"domcontentloaded"});
 await expect(favorite).toHaveAttribute("aria-pressed","true");
 await page.goto("/tractors/#research-workspace",{waitUntil:"domcontentloaded"});
 await expect(page.locator('[data-research-list="favorites"] li a').first()).toBeVisible();
 await page.locator('[data-research-list="favorites"] li a').nth(1).click();
 await expect(page.locator("#tc-left")).toHaveValue(model);
 await expect(page.locator("#tc-right")).toHaveValue("");
 await expect(page.locator("[data-research-save]")).toBeDisabled();
 const candidates=await page.locator("#tc-right option").evaluateAll(opts=>opts.map(o=>o.value));
 const secondId=candidates.find(id=>id&&id!==model);
 expect(secondId).toBeTruthy();
 // Explicitly choose a different published model before saving the pair.
 // Native select is the component state source, while browser combobox behavior
 // is covered separately against the actual bundled client.
 await page.locator("#tc-right").evaluate((select,id)=>{select.value=id;select.dispatchEvent(new Event("change",{bubbles:true}));},secondId);
 await expect(page.locator("#tc-share")).toBeEnabled();
 await page.locator("#tc-shared").click();
 const save=page.locator("[data-research-save]");
 await expect(save).toBeEnabled();
 await save.click();
 await expect(page.locator('[data-research-list="comparisons"] li a')).toHaveCount(1);
 const href=await page.locator('[data-research-list="comparisons"] li a').getAttribute("href");
 expect(new URL(href,page.url()).searchParams.get("view")).toBe("shared");
 await page.goto("/ja/tractors/#research-workspace",{waitUntil:"domcontentloaded"});
 await expect(page.locator('[data-research-list="comparisons"] li a')).toHaveCount(1);
 expect(await page.locator('[data-research-list="comparisons"] li a').getAttribute("href")).toMatch(/^\/ja\/compare\//);
 await page.locator("[data-research-clear-recent]").click();
 await expect(page.locator('[data-research-list="recent"] li a')).toHaveCount(0);
 page.once("dialog",dialog=>dialog.accept());await page.locator("[data-research-clear]").click();
 await expect(page.locator('[data-research-list="favorites"] li a')).toHaveCount(0);
 await expect(page.locator('[data-research-list="comparisons"] li a')).toHaveCount(0);
});

test("research history withdrawal updates another tab and preserves deliberate favorites",async({page,context})=>{
 await page.goto("/tr/tractors/",{waitUntil:"domcontentloaded"});
 const card=page.locator(".tractor-card").first();
 test.skip(!(await card.count()),"Offline build lacks published models.");
 const detail=await card.locator(".tractor-card-main").getAttribute("href");
 await page.goto(detail,{waitUntil:"domcontentloaded"});
 const history=page.locator("[data-research-history]");
 await expect(history).not.toBeChecked();await history.check();
 await page.locator("[data-research-favorite]").click();
 const second=await context.newPage();
 try{
  await second.goto(new URL(detail,page.url()).href,{waitUntil:"domcontentloaded"});
  await expect(second.locator("[data-research-history]")).toBeChecked();
  await second.locator("[data-research-history]").uncheck();
  await expect(history).not.toBeChecked();
  await expect(page.locator("[data-research-favorite]")).toHaveAttribute("aria-pressed","true");
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs_research_v1")).recent)).toEqual([]);
  await page.reload({waitUntil:"domcontentloaded"});
  await expect(history).not.toBeChecked();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("tractorvs_research_v1")).recent)).toEqual([]);
 }finally{await second.close();}
});

test("blocked local storage leaves research controls disabled rather than reporting a saved item",async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,"localStorage",{get(){throw new DOMException("Blocked","SecurityError");}});});
 await page.goto("/tr/tractors/#research-workspace",{waitUntil:"domcontentloaded"});
 const workspace=page.locator("#research-workspace");
 test.skip(!(await workspace.count()),"Offline build lacks published models.");
 await expect(workspace).toBeVisible();
 await expect(workspace.locator("[data-research-history]")).toBeDisabled();
 await expect(workspace.locator("[data-research-status]")).not.toBeEmpty();
 await expect(workspace.locator('[data-research-list="favorites"] a')).toHaveCount(0);
});
