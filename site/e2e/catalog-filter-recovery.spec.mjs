import {test,expect} from "@playwright/test";
import {installCatalogueFixture} from "./support/catalogue-fixture.mjs";
test("catalogue rejects stale facets, recovers from no results and keeps published links",async({page})=>{
  await installCatalogueFixture(page);
  await page.goto("/tr/tractors/?q=zzzz-qa-no-model-zzz&brand=nonexistent-qa-brand&power=invalid&year=invalid&sort=invalid&market=invalid",{waitUntil:"load"});
  const banner=page.locator("#tractorvs-analytics-banner");
  await expect(banner).toBeVisible();
  await page.locator("#tractorvs-analytics-reject").click();
  await expect(banner).toBeHidden();
  await expect.poll(()=>new URL(page.url()).searchParams.has("brand")).toBe(false);
  for(const param of ["power","year","sort","market"])expect(new URL(page.url()).searchParams.has(param)).toBe(false);
  const cards=page.locator(".tractor-card");
  expect(await cards.count()).toBeGreaterThan(0);
  await expect(page.locator(".tractor-card:visible")).toHaveCount(0);
  await expect(page.locator("#catalog-no-results")).toBeVisible();
  const reset=page.locator("#catalog-empty-reset");
  await expect(reset).toBeVisible();
  await reset.click();
  await expect(reset).toBeHidden();
  await expect(page.locator("#catalog-no-results")).toBeHidden();
  await expect(page.locator("#tractor-search")).toBeFocused();
  await expect(page.locator("#tractor-search")).toHaveValue("");
  await expect.poll(()=>new URL(page.url()).searchParams.has("q")).toBe(false);
  await expect(page.locator(".tractor-card:visible")).toHaveCount(await cards.count());
  await expect(page.locator(".tractor-card-main[href]").first()).toBeVisible();
  // Same-document history entries simulate a shared URL followed by another
  // filter state; restoring one must actually repaint cards and controls.
  await page.evaluate(()=>{
    history.pushState({qa:true},"","?q=zzzz-qa-no-model-zzz");
    history.pushState({qa:true},"","?q=another");
  });
  await page.goBack();
  await expect(page.locator("#tractor-search")).toHaveValue("zzzz-qa-no-model-zzz");
  await expect(page.locator(".tractor-card:visible")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("#tractor-search")).toHaveValue("");
  await expect(page.locator(".tractor-card:visible")).toHaveCount(await cards.count());
  await page.goForward();
  await expect(page.locator("#catalog-no-results")).toBeVisible();
});
