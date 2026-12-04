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

test("buyer journey links directly to existing localized cost, quote and exact-model review sections",()=>{
 const selection=read("src/components/TractorSelectionGuide.astro");
 const cost=read("src/components/FarmCost.astro");
 assert.ok(selection.includes('costPath+"#farm-ownership-alternatives"'));
 assert.ok(selection.includes('localizedPath(lang,"/guides/farm-cost-calculator/")'));
 assert.ok(cost.includes("data-purchase-tool-nav"));
 for(const [fragment,component] of [["farm-ownership-alternatives","FarmOwnershipAlternatives"],["purchase-quote-comparison","PurchaseQuoteComparison"],["purchase-review","DecisionWorkbench"]]){
  assert.ok(cost.includes('href="#'+fragment+'"'));
  assert.ok(read("src/components/"+component+".astro").includes('id="'+fragment+'"'));
  assert.ok(read("src/lib/language-route-state.mjs").includes('"#'+fragment+'"'));
 }
 for(const prefix of ["","tr/","[locale]/"])assert.ok(read("src/pages/"+prefix+"guides/farm-cost-calculator/index.astro").includes("FarmCost"));
});

test("new buyer shortcuts leave the existing fourteen-link calculator navigation contract intact",()=>{
 const cost=read("src/components/FarmCost.astro");
 assert.ok(cost.includes('<nav class="purchase-tool-jump"'));
 const first=cost.match(/<nav class="farm-tool-jump"[^>]*>([\s\S]*?)<\/nav>/);
 assert.ok(first);assert.equal([...first[1].matchAll(/<a href="#[^"]+">/g)].length,14);
});

test("buyer journey preserves its six ordered steps and places the extra ownership shortcut outside the list",()=>{
 const selection=read("src/components/TractorSelectionGuide.astro");
 const section=selection.match(/<section class="guide-practical" aria-labelledby="guide-buyer-journey">([\s\S]*?)<\/section>/)?.[1];
 assert.ok(section);
 assert.ok(section.includes('<ol>{buyerSteps.map(step=><li><a href={step.href}>{step.text}</a></li>)}</ol>'));
 const steps=selection.match(/const buyerSteps=\[([^\n]+)\];/)?.[1];
 assert.ok(steps);assert.equal([...steps.matchAll(/\{text:/g)].length,6);
 assert.ok(section.includes('</ol>\n        <p data-buyer-ownership-shortcut><a href={costPath+"#farm-ownership-alternatives"}>'));
});
