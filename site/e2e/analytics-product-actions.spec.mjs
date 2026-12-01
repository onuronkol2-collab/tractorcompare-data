import {test,expect} from "@playwright/test";

// Exercise real compiled analytics and advisor scripts in an isolated browser.
// Never transmit event hits to GA4/Clarity/Cloudflare from test traffic.
test.beforeEach(async({page})=>{
  await page.route("**/*",route=>{
    const host=new URL(route.request().url()).hostname;
    if(host==="localhost"||host==="127.0.0.1")return route.continue();
    return route.abort();
  });
});

const events=async page=>page.evaluate(()=>
  (window.dataLayer||[]).map(item=>Array.from(item))
    .filter(args=>args[0]==="event"));

async function simulatedCatalogSubmit(page){
  // The offline catalogue has no published cards; use a real native form
  // submit to verify the global listener without fabricating tractor IDs.
  await page.evaluate(()=>{
    let form=document.querySelector("#catalog-compare");
    if(!form){
      form=document.createElement("form");
      form.id="catalog-compare";
      document.body.appendChild(form);
    }
    form.addEventListener("submit",event=>event.preventDefault(),{once:true});
    form.requestSubmit();
  });
}

test("comparison launch is emitted only after approval and sends no form values",async({page})=>{
  await page.goto("/tr/compare/",{waitUntil:"domcontentloaded"});
  await expect(page.locator("#tractorvs-analytics-banner")).toBeVisible();
  await simulatedCatalogSubmit(page);
  expect(await events(page)).toEqual([]);
  await page.locator("#tractorvs-analytics-accept").click();
  expect(await events(page)).toEqual([["event","tractor_compare_view"]]);
  await simulatedCatalogSubmit(page);
  expect(await events(page)).toEqual([
    ["event","tractor_compare_view"],["event","tractor_compare_launch"]
  ]);
  await page.evaluate(()=>{
    const unrelated=document.createElement("form");
    unrelated.id="unrelated";
    unrelated.addEventListener("submit",event=>event.preventDefault());
    document.body.appendChild(unrelated);
    unrelated.requestSubmit();
  });
  expect((await events(page)).length).toBe(2);
});

test("advisor calculation emits exactly one event after visible valid result, not invalid input",async({page})=>{
  await page.goto("/tr/farm-advisor/",{waitUntil:"domcontentloaded"});
  await page.locator("#tractorvs-analytics-accept").click();
  expect(await events(page)).toEqual([["event","tractor_advisor_view"]]);
  await page.locator('input[name="implements"][value="mower"]').check();
  await page.locator("#farm-advisor-form button[type=submit]").click();
  await expect(page.locator("#advisor-results")).toBeVisible();
  expect(await events(page)).toEqual([
    ["event","tractor_advisor_view"],["event","tractor_advisor_calculated"]
  ]);
  await page.locator('#farm-advisor-form input[name="area"]').fill("0");
  await page.locator("#farm-advisor-form button[type=submit]").click();
  expect((await events(page)).length).toBe(2);
});

test("rejected consent never queues advisor conversion even when calculations succeed",async({page})=>{
  await page.goto("/tr/farm-advisor/",{waitUntil:"domcontentloaded"});
  await page.locator("#tractorvs-analytics-reject").click();
  await page.locator("#farm-advisor-form button[type=submit]").click();
  await expect(page.locator("#advisor-results")).toBeVisible();
  expect(await events(page)).toEqual([]);
  await expect(page.locator("script[data-tractorvs-ga4]")).toHaveCount(0);
});

const sharedStarts = async page => (await events(page)).filter(args => args[1] === "tractor_shared_start");

test("a shared blind guess counts its first real edit after consent, once", async ({page}) => {
  await page.goto("/tr/field-lab/#round=7565-field&guess=0");
  // An overflowing field-log input expands the mobile layout viewport and misaligns taps on the fixed consent card.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
  const guess = page.locator("[data-guess] input[name=guess]");
  await expect(guess).toBeEnabled();
  await guess.fill("100");
  expect(await sharedStarts(page)).toEqual([]);
  await page.locator("#tractorvs-analytics-accept").click();
  await guess.dispatchEvent("input");
  expect(await sharedStarts(page)).toEqual([]);
  await guess.fill("101");
  await guess.fill("102");
  expect(await sharedStarts(page)).toEqual([["event", "tractor_shared_start"]]);
});

test("a seed card and a blank sender guess are ordinary visits", async ({page}) => {
  await page.goto("/tr/field-lab/#round=7565-field");
  await page.locator("#tractorvs-analytics-accept").click();
  const guess = page.locator("[data-guess] input[name=guess]");
  await guess.fill("90");
  await page.goto("/tr/field-lab/#round=7565-field&guess=%20");
  await expect(guess).toHaveValue("");
  await guess.fill("95");
  expect(await sharedStarts(page)).toEqual([]);
});

const farmChallenge = {v:1,job:"plough",soil:"dry",unit:"da",depth:20,area:30,litres:42};
const fuelScenario = {v:1,unit:"da",currency:"TRY",area:2000,years:5,premium:30000,diesel:50,a:5.7,b:5.4,custom:false};
for (const [path, key, payload, selector] of [
  ["field-lab", "farm", farmChallenge, "[data-predict] input"],
  ["fuel-decision", "scenario", fuelScenario, "#fuel-lab form input[name=area]"],
]) {
  test(path + " counts a shared edit once and disarms a replaced invalid link", async ({page}) => {
    const route = "/tr/" + path + "/#";
    await page.goto(route + new URLSearchParams({[key]:JSON.stringify(payload)}));
    await page.locator("#tractorvs-analytics-accept").click();
    const input = page.locator(selector);
    const form = input.locator("xpath=ancestor::form");
    await expect(form).toHaveAttribute("data-shared-start", "");
    await page.goto(route + key + "=invalid");
    await expect(form).not.toHaveAttribute("data-shared-start", "");
    await input.fill("17");
    expect(await sharedStarts(page)).toEqual([]);
    await page.goto(route + new URLSearchParams({[key]:JSON.stringify(payload)}));
    await expect(form).toHaveAttribute("data-shared-start", "");
    await input.fill("18");
    await input.fill("19");
    expect(await sharedStarts(page)).toEqual([["event", "tractor_shared_start"]]);
  });
}

test("pilot cards attribute only known channels and omit the private URL", async ({page}) => {
  const base = "/tr/field-lab/";
  await page.goto(base + "?utm_campaign=ilk100&utm_source=gonen_oda&utm_medium=qr&extra=private#round=7565-field");
  await page.locator("#tractorvs-analytics-accept").click();
  const config = () => page.evaluate(() => (window.dataLayer || []).map(x => Array.from(x)).find(x => x[0] === "config")?.[2]);
  const clean = new URL(base, page.url()).href;
  expect(await config()).toMatchObject({page_location: clean, campaign_name:"ilk100", campaign_source:"gonen_oda", campaign_medium:"qr"});
  await page.goto(base + "?utm_campaign=ilk100&utm_source=unexpected&utm_medium=qr#farm=invalid");
  const unknown = await config();
  expect(unknown.page_location).toBe(clean);
  expect(unknown).not.toHaveProperty("campaign_source");
  expect(unknown).not.toHaveProperty("campaign_name");
});
