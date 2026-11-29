import {test,expect} from "@playwright/test";
test("field records aggregate with missing fuel and reset stale values",async({page})=>{
 await page.goto("/guides/farm-cost-calculator/");
 const tool=page.locator("[data-field-observation-v157]");
 await expect(tool).toBeVisible();
 const fill=async(index,record)=>{const r=tool.locator("[data-record]").nth(index);for(const [k,v] of Object.entries(record))await r.locator('[data-field="'+k+'"]').fill(v);};
 await fill(0,{area:"6",hours:"5",width:"3",speed:"6",fuel:"40"});
 await tool.locator('button[type="submit"]').click();
 await expect(tool.locator('[data-result="actual"]')).toHaveText("1.2");
 await tool.locator("[data-add]").click();
 await expect(tool.locator("[data-results]")).toBeHidden();
 await fill(1,{area:"1.5",hours:"1",width:"3",speed:"6"});
 await tool.locator('button[type="submit"]').click();
 await expect(tool.locator('[data-result="actual"]')).toHaveText("1.25");
 await expect(tool.locator('[data-result="fuelPerHa"]')).toHaveText("—");
 await tool.locator("[data-clear]").click();
 await expect(tool.locator("[data-record]")).toHaveCount(1);
 await expect(tool.locator("[data-results]")).toBeHidden();
});
