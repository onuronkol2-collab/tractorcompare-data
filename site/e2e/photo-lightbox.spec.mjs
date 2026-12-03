import {test,expect} from "@playwright/test";
test("full-size photo failure retains attribution and restores focus without accepting relative source",async({page})=>{
 await page.route("**/__qa-photo-missing.jpg",route=>route.fulfill({status:404,body:"missing"}));
 await page.route("**/__qa-photo-ok.svg",route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="green"/></svg>'}));
 await page.goto("/tr/",{waitUntil:"load"});
 // A fresh mobile visit shows the real privacy notice over the bottom of the page.
 // Use the normal decline interaction; never force a click, hide consent with CSS,
 // grant tracking consent, or bypass any lightbox assertion.
 const banner=page.locator("#tractorvs-analytics-banner");
 await expect(banner).toBeVisible();
 await page.locator("#tractorvs-analytics-reject").click();
 await expect(banner).toBeHidden();
 const dialog=page.locator("#tractor-photo-dialog"),image=page.locator("#tractor-photo-dialog-img"),error=page.locator("#tractor-photo-dialog-error");
 await page.evaluate(()=>{
  const button=document.createElement("button");button.id="qa-photo-opener";button.type="button";button.textContent="QA photo fixture";
  Object.assign(button.dataset,{tractorPhoto:"",photoUrl:"/__qa-photo-missing.jpg",photoSource:"relative-source",photoLicense:"https://creativecommons.org/licenses/by/4.0/",photoCredit:"QA source",photoLicenseName:"CC BY 4.0",photoLabel:"QA fixture"});
  document.querySelector("main").prepend(button);
 });
 const opener=page.locator("#qa-photo-opener");
 await opener.click();await expect(dialog).not.toBeVisible();
 await opener.evaluate(el=>el.dataset.photoSource="https://example.org/qa-source");
 await opener.click();await expect(dialog).toBeVisible();
 await expect(error).toContainText("Tam boyutlu fotoğraf yüklenemedi");
 await expect(error).toBeVisible();
 await expect(image).toBeHidden();
 await expect(dialog.locator("#tractor-photo-dialog-credit a")).toHaveAttribute("href","https://example.org/qa-source");
 await expect(dialog.locator("#tractor-photo-dialog-license a")).toHaveAttribute("href","https://creativecommons.org/licenses/by/4.0/");
 await page.keyboard.press("Escape");await expect(dialog).not.toBeVisible();await expect(opener).toBeFocused();
 await opener.evaluate(el=>el.dataset.photoUrl="/__qa-photo-ok.svg");
 await opener.click();await expect(dialog).toBeVisible();await expect(error).toBeHidden();
 await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBe(16);
 await expect(image).toBeVisible();
 await dialog.locator("[data-photo-close]").click();await expect(dialog).not.toBeVisible();await expect(opener).toBeFocused();
});
