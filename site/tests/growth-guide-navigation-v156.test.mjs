import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("existing EN/TR guides are discoverable without invalidating the 24 independent review drafts",()=>{
 const source=read("src/components/TractorTechnicalDeepDive.astro");
 const sha=createHash("sha1").update("blob "+Buffer.byteLength(source)+"\0").update(source).digest("hex");
 for(const topic of ["pto","hydraulic","power"])for(const region of ["western","eastern"]){
  const d=JSON.parse(read("docs/translation-review/"+topic+"-"+region+"-languages-draft.json"));
  assert.equal(d.sourceComponentBlobSha,sha);
  assert.equal(d.notForPublication,true);
  assert.equal(d.reviewed,false);
 }
 const selection=read("src/components/TractorSelectionGuide.astro");
 assert.ok(selection.includes('lang==="en"||lang==="tr"?TECHNICAL_DEEP_DIVES.map'));
 assert.ok(selection.includes('relatedTechnicalGuides.map(link=><li><a href={link.href}>'));
 for(const slug of ["pto-and-power-take-off","tractor-engine-power-and-torque","tractor-hydraulic-lift-explained"])for(const prefix of ["","tr/"]){
  assert.ok(read("src/pages/"+prefix+"guides/"+slug+"/index.astro").includes("TractorTechnicalDeepDive"));
 }
});
