import {test,expect} from "@playwright/test";
test.beforeEach(async({page})=>{
 await page.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
});
test("share field conditions without prices and restore without analytics",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/");
 await page.evaluate(()=>localStorage.setItem("tractorvs_analytics_choice_v3","accepted"));
 await page.reload();
 const form=page.locator('[data-extra-form="scenario"]');
 await form.locator('[name="unit"]').selectOption("decare");
 await form.locator('[name="area"]').fill("170");
 await form.locator('[name="price"]').fill("12345");
 await form.locator('[name="a-other"]').fill("9876");
 await page.locator("[data-field-share-create]").click();
 const link=page.locator("[data-field-share-link]");
 await expect(link).toBeVisible();
 const href=await link.inputValue(),url=new URL(href);
 expect(url.searchParams.get("field-share")).toBe("1");
 expect(href).not.toMatch(/price|other|12345|9876/);
 await page.goto(href);
 await expect(form.locator('[name="area"]')).toHaveValue("170");
 await expect(form.locator('[name="unit"]')).toHaveValue("decare");
 await expect(form.locator('[name="price"]')).toHaveValue("1");
 await expect(form.locator('[name="a-other"]')).toHaveValue("0");
 await expect(page.locator("[data-field-share-status]")).not.toBeEmpty();
 expect(new URL(page.url()).hash).toBe("#farm-scenarios");
 await expect(page.locator("script[data-tractorvs-ga4],script[data-tractorvs-clarity],script[data-tractorvs-cloudflare]")).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem("tractorvs_analytics_choice_v3"))).toBe("accepted");
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('[data-scenario-result="left-capacity"]')).not.toHaveText("—");
});
test("invalid shared payload does not change inputs; ordinary path keeps consent controls",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/?field-share=1#field-scenario-v1=area=99999999");
 await expect(page.locator('[data-extra-form="scenario"] [name="area"]')).toHaveValue("10");
 await expect(page.locator("[data-field-share-status]")).not.toBeEmpty();
 await page.evaluate(()=>localStorage.setItem("tractorvs_analytics_choice_v3","accepted"));
 await page.goto("/tr/guides/farm-cost-calculator/");
 await expect(page.locator("script[data-tractorvs-ga4]")).toHaveCount(1);
});
