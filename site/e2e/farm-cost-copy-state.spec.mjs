import {test,expect} from "@playwright/test";
test("cost copy clears stale results and ignores an earlier clipboard completion",async({page})=>{
 await page.addInitScript(()=>{
  window.__costClipboardWrites=[];
  window.__costClipboardResolve=[];
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText(text){window.__costClipboardWrites.push(text);return new Promise(resolve=>window.__costClipboardResolve.push(resolve));}}});
 });
 await page.goto("/tr/guides/farm-cost-calculator/");
 const form=page.locator("#farm-cost-form"),area=form.locator('[name="area"]'),unit=form.locator('[name="areaUnit"]'),copy=page.locator("[data-copy-cost]"),result=page.locator('[data-cost-result="capacity"]'),status=page.locator("[data-cost-copy-status]");
 await expect(copy).toBeEnabled();
 await expect(result).not.toHaveText("—");
 await copy.click();
 await expect.poll(()=>page.evaluate(()=>window.__costClipboardWrites.length)).toBe(1);
 await area.fill("20");await expect(copy).toBeDisabled();await expect(result).toHaveText("—");
 await page.evaluate(()=>window.__costClipboardResolve.shift()());
 await expect(status).toHaveText("");
 await form.locator('button[type="submit"]').click();await expect(copy).toBeEnabled();
 await area.evaluate(el=>el.value="25"); // programmatic/browser restoration without input event
 await copy.click();await expect(copy).toBeDisabled();await expect(result).toHaveText("—");
 expect(await page.evaluate(()=>window.__costClipboardWrites.length)).toBe(1);
 await unit.selectOption("m2");await expect(area).toHaveAttribute("min","1");
 await form.evaluate(el=>el.reset());
 await expect(unit).toHaveValue("ha");await expect(area).toHaveAttribute("min","0.0001");
 await expect(copy).toBeDisabled();
 await form.locator('button[type="submit"]').click();
 await expect(copy).toBeEnabled();await expect(result).not.toHaveText("—");
});


test("eventless form changes during a pending clipboard write retire the visible calculation",async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText(){return new Promise(resolve=>{window.__completeCostCopy=resolve;});}}});
 });
 await page.goto("/tr/guides/farm-cost-calculator/");
 const form=page.locator("#farm-cost-form"),copy=page.locator("[data-copy-cost]"),result=page.locator('[data-cost-result="capacity"]');
 await expect(copy).toBeEnabled();await copy.click();
 await expect.poll(()=>page.evaluate(()=>typeof window.__completeCostCopy)).toBe("function");
 await form.locator('[name="area"]').evaluate(el=>el.value="33");
 await page.evaluate(()=>window.__completeCostCopy());
 await expect(copy).toBeDisabled();await expect(result).toHaveText("—");
 await expect(page.locator("[data-cost-copy-status]")).toHaveText("");
});
