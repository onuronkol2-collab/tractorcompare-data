import {test,expect} from "@playwright/test";
const key="tractorvs:model-shortlist:v1";
test("shortlist keeps unavailable records, rejects ambiguous identities and refreshes other-tab changes",async({page,context})=>{
 // Synthetic options only in an intercepted local document, never production.
 const rows=[
  ["fixture-one","One","11111111-1111-1111-1111-111111111111"],
  ["fixture-two","Two","22222222-2222-2222-2222-222222222222"],
  ["fixture-three","Three","33333333-3333-3333-3333-333333333333"],
  ["fixture-collision-a","Collision A","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"],
  ["fixture-collision-b","Collision B","AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA"]
 ];
 await context.route("**/tr/guides/farm-cost-calculator/",async route=>{
  const response=await route.fetch();expect(response.ok()).toBeTruthy();
  const html=await response.text(),pattern=/(<select\b[^>]*\bdata-equipment-model\b[^>]*>)[\s\S]*?(<\/select>)/;
  expect(html).toMatch(pattern);
  const options='<option value="">Fixture selection</option>'+rows.map(([slug,name,id])=>'<option value="'+slug+'" data-model-id="'+id+'" data-model-link="/tr/tractors/'+slug+'/" data-model-facts="[]" data-review-facts="[]">'+name+'</option>').join("");
  await route.fulfill({response,body:html.replace(pattern,(_,open,close)=>open+options+close)});
 });
 await page.addInitScript(({key})=>localStorage.setItem(key,JSON.stringify(["fixture-old","fixture-one"])),{key});
 await page.goto("/tr/guides/farm-cost-calculator/");
 await page.locator("#tractorvs-analytics-reject").click();
 const root=page.locator("[data-model-context]"),select=root.locator("[data-equipment-model]"),list=root.locator("[data-shortlist-rows]"),add=root.locator("[data-shortlist-add]"),compare=root.locator("[data-shortlist-compare]");
 await expect(select).toBeEnabled();
 await expect(select.locator('option[value^="fixture-collision"]')).toHaveCount(0);
 await expect(list).toContainText("fixture-old");
 await select.selectOption("fixture-two");await add.click();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual(["fixture-old","fixture-one","fixture-two"]);
 const other=await context.newPage();
 try{
  await other.goto("/tr/guides/farm-cost-calculator/");
  await other.evaluate(key=>localStorage.setItem(key,JSON.stringify(["fixture-old","fixture-one","fixture-two","fixture-three"])),key);
  await expect(list.locator("li")).toHaveCount(4);
  const choices=list.locator("[data-shortlist-choice]");
  await expect(choices).toHaveCount(3);
  await choices.nth(0).check();await choices.nth(1).check();
  await expect(compare).toBeEnabled();await expect(choices.nth(2)).toBeDisabled();
  await choices.nth(1).uncheck();await expect(choices.nth(2)).toBeEnabled();await expect(compare).toBeDisabled();
  await list.locator("li").filter({hasText:"fixture-old"}).getByRole("button").click();
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual(["fixture-one","fixture-two","fixture-three"]);
  await other.evaluate(key=>localStorage.setItem(key,"{invalid"),key);
  await expect(add).toBeDisabled();await expect(compare).toBeDisabled();
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe("{invalid");
  const reset=root.locator("[data-shortlist-reset]");await expect(reset).toBeVisible();await expect(reset).toBeEnabled();
  page.once("dialog",dialog=>dialog.dismiss());await reset.click();
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe("{invalid");
  page.once("dialog",dialog=>dialog.accept());await reset.click();
  await expect(reset).toBeHidden();await expect(add).toBeEnabled();
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe("[]");
  await add.click();expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual(["fixture-two"]);
 }finally{await other.close();}
});

test("buyer guide retains its six ordered steps and the separately linked ownership comparison in all ten locales",async({page})=>{
 test.setTimeout(120000);
 for(const lang of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/guides/choosing-a-tractor/#guide-buyer-journey");
  const section=page.locator('section[aria-labelledby="guide-buyer-journey"]');
  await expect(section.locator("ol a")).toHaveCount(6);
  await expect(section.locator("[data-buyer-ownership-shortcut] a")).toHaveAttribute("href",prefix+"/guides/farm-cost-calculator/#farm-ownership-alternatives");
 }
});
