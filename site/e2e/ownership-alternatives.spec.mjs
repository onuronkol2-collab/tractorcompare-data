import {test,expect} from "@playwright/test";
test("equivalent-work cost comparison is blank, local, validates and clears stale results",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-alternatives");
 await page.locator("#tractorvs-analytics-reject").click();
 const root=page.locator("#farm-ownership-alternatives"),form=root.locator("form"),result=root.locator("[data-alt-results]");
 await expect(result).toBeHidden();
 await expect(form.locator('[data-alt-input="left.purchase"]')).toHaveValue("");
 await expect(form.locator("input[name]")).toHaveCount(0);
 const initialUrl=page.url();
 const initialStore=await page.evaluate(()=>JSON.stringify(localStorage));
 const fill=async(k,v)=>form.locator('[data-alt-input="'+k+'"]').fill(String(v));
 await fill("years",5);await fill("annualWorkload",100);await fill("highFactor",2);
 const l={purchase:60000,resale:35000,annualFixed:3000,annualHours:400,fuelPerHour:8,fuelPrice:1,otherPerHour:10};
 const r={purchase:80000,resale:45000,annualFixed:3000,annualHours:300,fuelPerHour:10,fuelPrice:1,otherPerHour:10};
 for(const [side,values] of [["left",l],["right",r]])for(const [key,value] of Object.entries(values))await fill(side+"."+key,value);
 await form.locator('button[type="submit"]').click();await expect(result).toBeHidden();
 await form.locator('[data-alt-input="sameWork"]').check();await form.locator('button[type="submit"]').click();
 await expect(result).toBeVisible();
 const central=result.locator('[data-alt-row="1"]');
 await expect(central.locator("[data-alt-left]")).toHaveText("15.200");
 await expect(central.locator("[data-alt-right]")).toHaveText("16.000");
 await expect(central.locator("[data-alt-difference]")).toHaveText("800");
 await expect(central.locator("[data-alt-per-left]")).toHaveText("152");
 const preview=root.locator("[data-project-report-preview]");await expect(preview).toBeVisible();await preview.locator("summary").click();
 await expect(preview.locator("textarea")).toHaveValue(/15\.200/);await expect(preview.locator("textarea")).toHaveValue(/16\.000/);
 await expect(root.locator("[data-alt-download]")).toBeEnabled();
 await fill("left.resale",70000);await expect(result).toBeHidden();await expect(preview.locator("textarea")).toHaveValue("");await form.locator('button[type="submit"]').click();await expect(result).toBeHidden();
 await form.locator('button[type="reset"]').click();await expect(form.locator('[data-alt-input="left.purchase"]')).toHaveValue("");await expect(result).toBeHidden();
 expect(page.url()).toBe(initialUrl);expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(initialStore);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
});
test("same-work tool is present and masked in all ten calculator locales",async({request})=>{
 for(const lang of ["","tr/","de/","fr/","es/","pt-br/","ru/","zh/","ja/","hi/"]){
  const response=await request.get("/"+lang+"guides/farm-cost-calculator/");expect(response.status()).toBe(200);const html=await response.text();
  expect(html).toContain('id="farm-ownership-alternatives"');expect(html).toContain('data-ownership-alternatives');expect(html).toContain('data-alt-controls');
 }
});
