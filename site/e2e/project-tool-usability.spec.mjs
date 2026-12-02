import {test,expect} from "@playwright/test";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
test.beforeEach(async({page})=>{
 await page.route("**/*",r=>["127.0.0.1","localhost"].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test("private farm task links resolve uniquely and controls fit a narrow viewport in ten locales",async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:320,height:800});
 for(const lang of locales){
  const prefix=lang==="en"?"":"/"+lang;
  await page.goto(prefix+"/field-lab/");
  for(const id of ["farm-overview","farm-planner","field-log","machinery","farm-accounts","farm-backup"]){
   const root=page.locator("#"+id);
   await expect(root).toBeVisible();
   const links=root.locator("[data-project-tool-nav] a");
   expect(await links.count()).toBeGreaterThan(0);
   for(const href of await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")))){
    expect(href).toMatch(/^#[a-z0-9-]+$/);
    await expect(page.locator(href)).toHaveCount(1);
   }
   const fit=await root.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return b.left>=-1&&b.right<=document.documentElement.clientWidth+1;
   });
   expect(fit,id+" "+lang).toBe(true);
  }
 }
});
test("investment deep links and repeat clicks open only the requested disclosure",async({page})=>{
 await page.goto("/tr/guides/farm-cost-calculator/#farm-ownership-plan");
 const own=page.locator("#farm-ownership-plan"),fleet=page.locator("#farm-field-plan");
 await expect(own).toHaveAttribute("open","");
 await expect(fleet).not.toHaveAttribute("open","");
 await own.locator("summary").click();
 await expect(own).not.toHaveAttribute("open","");
 await page.locator('a[data-project-disclosure-link][href="#farm-ownership-plan"]').click();
 await expect(own).toHaveAttribute("open","");
 await page.locator('a[data-project-disclosure-link][href="#farm-field-plan"]').click();
 await expect(fleet).toHaveAttribute("open","");
});
