import {test, expect} from "@playwright/test";

test("the homepage finds a field tool by its everyday name with the keyboard", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("/tr/");
  const query = page.locator("#home-model-query");
  await query.fill("mazot");
  const hit = page.locator("#home-search-results .home-tool-option").first();
  await expect(hit).toHaveAttribute("href","/tr/guides/farm-cost-calculator/#farm-cost-form");
  await query.press("ArrowDown");
  await expect(hit).toHaveAttribute("aria-selected","true");
  await query.press("Enter");
  await expect(page.locator("#farm-cost-form")).toBeInViewport();
});

test("submitting a tool query opens site results with the complete query", async ({page}) => {
  await page.goto("/de/");
  const query = page.locator("#home-model-query");
  await query.fill("Kraftstoff");
  await expect(page.locator("#home-search-results .home-tool-option").first()).toBeVisible();
  await query.press("Enter");
  await expect(page.locator("#finder-query")).toHaveValue("Kraftstoff");
  await expect(page.locator('.finder-group li:visible a[href$="#farm-cost-form"]')).toBeVisible();
});

test("search reveals destinations inside closed groups and restores their state", async ({page}) => {
  await page.goto("/tr/explore/");
  const group = page.locator(".finder-group").filter({has:page.locator("#finder-work")});
  const more = group.locator(".finder-more");
  const calendar = more.locator('a[href$="#farm-calendar"]');
  await expect(calendar).toBeHidden();
  const label = (await calendar.textContent()).trim();
  await page.locator("#finder-query").fill(label);
  await expect(calendar).toBeVisible();
  await page.locator("[data-finder-reset]").click();
  await expect(calendar).toBeHidden();
  await more.locator("summary").click();
  await expect(calendar).toBeVisible();
});

test("the home search button describes both model and tool searches in every locale", async ({page}) => {
  for (const prefix of ["","/tr","/zh","/hi","/pt-br","/fr","/de","/ru","/ja","/es"]) {
    await page.goto(prefix+"/explore/");
    const label = (await page.locator(".finder-form button").innerText()).trim();
    expect(label.length).toBeGreaterThan(0);
    await page.goto(prefix+"/");
    await expect(page.locator(".home-find button[type=submit]")).toHaveAccessibleName(label);
    const help = (await page.locator("#home-search-hint").textContent()).trim();
    expect(help.length).toBeGreaterThan(0);
    await expect(page.locator("#home-model-query")).toHaveAccessibleDescription(help);
  }
});
