import {test,expect} from "@playwright/test";
test("annual partial budget calculates and clears stale report",async({page})=>{
 await page.goto("/guides/farm-cost-calculator/");
 const tool=page.locator("[data-partial-budget]");
 await expect(tool).toBeVisible();
 for(const [key,value] of Object.entries({addedReturns:"2000",reducedCosts:"3000",addedCosts:"4000",reducedReturns:"500"}))await tool.locator('input[name="'+key+'"]').fill(value);
 await tool.locator('button[type="submit"]').click();
 await expect(tool.locator('[data-budget-result="net"]')).toHaveText("500");
 await expect(tool.locator('[data-budget-result="adverse"]')).toHaveText("-450");
 await expect(tool.locator('[data-budget-result="favorable"]')).toHaveText("1,450");
 await expect(tool.locator("[data-budget-download]")).toBeEnabled();
 await tool.locator('input[name="addedCosts"]').fill("4001");
 await expect(tool.locator("[data-budget-results]")).toBeHidden();
 await expect(tool.locator("[data-budget-download]")).toBeDisabled();
});
