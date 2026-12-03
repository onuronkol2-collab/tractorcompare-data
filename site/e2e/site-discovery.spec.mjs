import {expect,test} from "@playwright/test";
import {installCatalogueFixture} from "./support/catalogue-fixture.mjs";

for (const [prefix,term] of [["/tr","mazot"],["","diesel"],["/de","Kraftstoff"],["/ja","軽油"],["/hi","डीजल"]]) {
  test("site search reaches a real cost tool and restores the query " + (prefix || "en"),async ({page}) => {
    await page.setViewportSize({width:360,height:800});
    await page.goto(prefix+"/forum/");
    const entry=page.locator(".wayfinding-find");
    await expect(entry).toBeVisible();
    await entry.click();
    const query=page.locator("#finder-query");
    await expect(page.locator("[data-site-finder]")).toHaveAttribute("data-finder-ready", "true");
    await query.fill(term);
    const cost=page.locator('.finder-group li:visible a[href$="/guides/farm-cost-calculator/#farm-cost-form"]');
    await expect(cost).toBeVisible();
    await page.reload();
    await expect(query).toHaveValue(term);
    await cost.click();
    await expect(page.locator("#farm-cost-form")).toBeInViewport();
    await page.goBack();
    await expect(query).toHaveValue(term);
    await page.locator("[data-finder-reset]").click();
    await expect(query).toBeFocused();
    await expect(page.locator(".finder-group:visible")).toHaveCount(3);
  });
}

test("unmatched search offers correction and catalogue fallback",async ({page}) => {
  await page.goto("/tr/explore/?q=zzq999xx");
  await expect(page.locator("[data-finder-empty]")).toBeVisible();
  await expect(page.locator("[data-finder-catalog]")).toHaveAttribute("href","/tr/tractors/?q=zzq999xx");
  await page.locator("[data-finder-reset]").click();
  await expect(page.locator("[data-finder-empty]")).toBeHidden();
  await expect(page.locator("[data-finder-catalog]")).toHaveAttribute("href","/tr/tractors/");
});

test.describe("static browsing", () => {
  test.use({javaScriptEnabled:false});
  test("directory groups and catalogue search remain available",async ({page}) => {
    await page.goto("/tr/explore/");
    await expect(page.locator(".finder-group:visible")).toHaveCount(3);
    await expect(page.locator(".finder-group a").first()).toHaveAttribute("href","/tr/tractors/");
    await expect(page.locator(".finder-form")).toHaveAttribute("action","/tr/tractors/");
  });
});

for (const [locale, width, textScale] of [["tr",320,1],["de",768,2],["fr",1281,1],["hi",390,1],["pt-br",1440,1]]) {
  test(`translated cards and navigation have separate text regions at ${width}px in ${locale}`, async ({ page }) => {
    await page.setViewportSize({width,height:850});
    await page.goto("/"+locale+"/");
    if (textScale > 1) await page.addStyleTag({content:"html {font-size:200% !important}"});
    const issues = await page.evaluate(() => {
      const issues = [];
      const boxes = element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return Array.from(range.getClientRects()).filter(r => r.width && r.height);
      };
      const overlaps = (a,b) => a.left < b.right-.5 && b.left < a.right-.5 &&
        a.top < b.bottom-.5 && b.top < a.bottom-.5;
      const check = (elements,label) => {
        const groups = elements.map(boxes);
        groups.forEach((group,i) => {
          for (const r of group) {
            if (r.left < -1 || r.right > document.documentElement.clientWidth+1) issues.push(label+" overflow");
            if (groups.slice(i+1).some(rest => rest.some(other => overlaps(r,other)))) issues.push(label+" overlap");
          }
        });
      };
      for (const card of document.querySelectorAll(".home-editorial-card"))
        check([...card.children],"editorial card");
      check([...document.querySelectorAll(".wayfinding-find > strong,.wayfinding-find > span")],"search");
      check([...document.querySelectorAll(".desktop-nav > a")],"desktop navigation");
      return issues;
    });
    await expect(page.locator(".home-editorial-card")).toHaveCount(2);
    expect(issues).toEqual([]);
  });
}

test("the updated directory reaches the farm calendar and preserves its section after navigation", async ({page}) => {
  await page.goto("/tr/explore/?q=bir&q=iki");
  await expect(page.locator("#finder-query")).toHaveValue("");
  const link = page.locator('.finder-group a[href$="/field-lab/#farm-calendar"]');
  // The redesign places the calendar in a collapsed native details group.
  // Read its actual DOM label without depending on hidden innerText behavior.
  await expect(link).toHaveCount(1);
  await expect(link).toBeHidden();
  const label = (await link.textContent()).trim();
  expect(label).not.toBe("");
  await page.locator("#finder-query").fill(label);
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/tr\/field-lab\/#farm-calendar$/);
  await expect(page.locator("#farm-calendar")).toHaveText(label);
  await expect(page.locator("#farm-calendar")).toBeInViewport();
});


test("finder preserves input entered before its deferred scripts initialize", async ({page}) => {
  let releaseScripts;
  const scriptsReady = new Promise(resolve => { releaseScripts = resolve; });
  // Delay external scripts, not the static HTML or the native GET form.
  await page.route("**/*", async route => {
    if (route.request().resourceType() === "script") await scriptsReady;
    await route.continue();
  });
  const host = page.locator("[data-site-finder]");
  const query = page.locator("#finder-query");
  try {
    await page.goto("/tr/explore/?q=previous", {waitUntil:"commit"});
    await expect(query).toBeVisible();
    await expect(host).not.toHaveAttribute("data-finder-ready", "true");
    await query.fill("mazot");
    await expect(query).toHaveValue("mazot");
  } finally {
    releaseScripts();
  }
  await expect(host).toHaveAttribute("data-finder-ready", "true");
  await page.waitForLoadState("load");
  await expect(query).toHaveValue("mazot");
  // Mount and initial pageshow render local text without publishing it.
  await expect(page).toHaveURL(/\/tr\/explore\/\?q=previous$/);
  const cost = page.locator('.finder-group li:visible a[href$="/guides/farm-cost-calculator/#farm-cost-form"]');
  await expect(cost).toBeVisible();
  // Explicit submission retains the existing shareable/reloadable URL behavior.
  await query.press("Enter");
  await expect(page).toHaveURL(/\/tr\/explore\/\?q=mazot$/);
  await cost.click();
  await expect(page.locator("#farm-cost-form")).toBeInViewport();
  await page.goBack();
  await expect(query).toHaveValue("mazot");
});


test("finder never commits unfinished composition text even if compositionstart preceded initialization",async({page})=>{
 await page.goto("/tr/explore/?q=mazot");
 const host=page.locator("[data-site-finder]"),input=page.locator("#finder-query");
 await expect(host).toHaveAttribute("data-finder-ready","true");
 const cost=page.locator('.finder-group li:visible a[href$="/guides/farm-cost-calculator/#farm-cost-form"]');
 await expect(cost).toBeVisible();
 await input.evaluate(el=>{
  el.value="未確定";el.dispatchEvent(new InputEvent("input",{bubbles:true,isComposing:true}));
  el.form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
 });
 await expect(page).toHaveURL(/\/tr\/explore\/\?q=mazot$/);
 await expect(cost).toBeVisible();
 await input.evaluate(el=>{el.value="zz-no-finder-900003";el.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true}));});
 await expect(page).toHaveURL(/q=zz-no-finder-900003$/);
 await expect(page.locator("[data-finder-empty]")).toBeVisible();
 await page.locator("[data-finder-reset]").click();
 await expect(input).toHaveValue("");await expect(input).toBeFocused();
 await expect(page).toHaveURL(/\/tr\/explore\/$/);
});


test("catalogue preserves text entered before deferred scripts without publishing it on mount",async({page})=>{
 let releaseScripts;
 const scriptsReady=new Promise(resolve=>{releaseScripts=resolve;});
 await page.route("**/*",async route=>{
  const request=route.request();
  if(!["127.0.0.1","localhost"].includes(new URL(request.url()).hostname)){await route.abort();return;}
  if(request.resourceType()==="script")await scriptsReady;
  await route.continue();
 });
 // The offline build intentionally has no public database catalogue.
 // Reuse the existing test-only cards; delay only external scripts.
 await installCatalogueFixture(page);
 await page.addInitScript(()=>{try{localStorage.setItem("tractorvs_analytics_choice_v3","rejected");}catch{}});
 const input=page.locator("#tractor-search"),panel=page.locator("#catalog-facet-panel");
 const cards=page.locator("#tractor-card-grid .tractor-card");
 const original="/tr/tractors/?q=previous";
 try{
  const response=await page.goto(original,{waitUntil:"commit"});
  expect(response?.status()).toBe(200);
  await expect(input).toBeVisible();await expect(panel).toBeHidden();
  await expect(cards.first()).toBeAttached();
  expect(await cards.count()).toBeGreaterThan(0);
  await input.fill("qa-no-match-900009");
  await expect(input).toHaveValue("qa-no-match-900009");
 }finally{releaseScripts();}
 await page.waitForLoadState("load");
 await expect(panel).toBeVisible();
 await expect(input).toHaveValue("qa-no-match-900009");
 await expect(page).toHaveURL(/\/tr\/tractors\/\?q=previous$/);
 await expect(page.locator("#catalog-no-results")).toBeVisible();
 await expect(page.locator("#tractor-card-grid .tractor-card:visible")).toHaveCount(0);
 // Facets and sort are not authorization to publish unrelated local text.
 const sort=page.locator("#catalog-facet-sort"),power=page.locator("#catalog-facet-power");
 const language=page.locator("[data-language-choice]").first();
 await sort.selectOption("powerAsc");
 await expect.poll(()=>new URL(page.url()).searchParams.get("sort")).toBe("powerAsc");
 await expect.poll(()=>new URL(page.url()).searchParams.get("q")).toBe("previous");
 await expect.poll(()=>language.evaluate(el=>new URL(el.href).searchParams.get("q"))).toBe("previous");
 await power.selectOption("up50");
 await expect.poll(()=>new URL(page.url()).searchParams.get("power")).toBe("up50");
 await expect.poll(()=>new URL(page.url()).searchParams.get("q")).toBe("previous");
 await expect(input).toHaveValue("qa-no-match-900009");
 await expect(page.locator("#tractor-card-grid .tractor-card:visible")).toHaveCount(0);
 await power.selectOption("");await sort.selectOption("brand");
 await expect(page).toHaveURL(/\/tr\/tractors\/\?q=previous$/);
 await input.fill("qa-no-match-900010");
 await expect(page).toHaveURL(/\/tr\/tractors\/\?q=qa-no-match-900010$/);
 await page.locator("#catalog-search-clear").click();
 await expect(input).toHaveValue("");await expect(page).toHaveURL(/\/tr\/tractors\/$/);
 await expect(page.locator("#catalog-no-results")).toBeHidden();
 await expect(page.locator("#tractor-card-grid .tractor-card:visible")).toHaveCount(await cards.count());
});
