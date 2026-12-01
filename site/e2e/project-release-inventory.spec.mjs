import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
import {LOCALE_TAGS} from "../src/lib/locales.ts";
const inv=JSON.parse(readFileSync(new URL("../docs/tractorvs-2030/project-inventory.json",import.meta.url),"utf8"));
const groups=new Map();
for(const p of inv.projects){
 const plan=p.readiness.releasePlan,[base,anchor]=plan.route.split("#");
 if(!/^\/[a-z0-9/-]+\/$/.test(base)||anchor&&!/^[a-z0-9-]+$/.test(anchor))throw Error("invalid inventory route");
 for(const lang of plan.locales){
  if(!Object.hasOwn(LOCALE_TAGS,lang))throw Error("invalid inventory locale");
  const path=(lang==="en"?"":"/"+lang)+base;
  const entry=groups.get(path)||{lang,anchors:new Set(),ids:[]};
  if(anchor)entry.anchors.add(anchor);entry.ids.push(p.id);groups.set(path,entry);
 }
}
// Group by locale, fetch each distinct static route once per browser project.
// Parse the actual SSR response inertly; no external requests or scripts are
// needed. This is route/section smoke coverage, not functional acceptance.
for(const lang of Object.keys(LOCALE_TAGS)){
 test("active project route and section smoke — "+lang,async({request,page})=>{
  test.setTimeout(90000);
  await page.route("**/*",route=>route.abort());
  const rows=[...groups].filter(([,v])=>v.lang===lang);
  expect(rows.length).toBeGreaterThan(0);
  for(const [path,entry] of rows){
   const response=await request.get(path,{maxRedirects:0});
   expect(response.status(),path).toBe(200);
   expect(response.headers()["content-type"]||"",path).toContain("text/html");
   const html=await response.text(),anchors=[...entry.anchors];
   const parsed=await page.evaluate(({html,anchors})=>{
    const doc=new DOMParser().parseFromString(html,"text/html"),ids=new Map();
    for(const node of doc.querySelectorAll("[id]"))ids.set(node.id,(ids.get(node.id)||0)+1);
    return {lang:doc.documentElement.lang,anchors:anchors.map(id=>[id,ids.get(id)||0])};
   },{html,anchors});
   expect(parsed.lang,path).toBe(LOCALE_TAGS[lang]);
   for(const [id,count] of parsed.anchors)expect(count,path+"#"+id).toBe(1);
  }
 });
}
