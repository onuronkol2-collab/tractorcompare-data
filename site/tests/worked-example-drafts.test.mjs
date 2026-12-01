import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifyWorkedExampleDrafts} from "../scripts/verify-worked-example-drafts.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const component=read("src/components/TractorTechnicalDeepDive.astro");
const draft=()=>JSON.parse(read("docs/translation-review/technical-guide-worked-examples-draft.json"));
test("both new technical examples have exact bilingual source, eight draft locales and unchanged numeric units",()=>{
 assert.deepEqual(verifyWorkedExampleDrafts(draft(),component),{locales:8,examples:16,paragraphs:48,uiLabels:16,linkLabels:24,publicationApproved:false,semanticReviewRequired:true});
});
test("source revision, false approval, altered quantity, unit or missing locale fail closed",()=>{
 for(const mutate of [
  d=>{d.sourceComponentBlobSha="0".repeat(40)},
  d=>{d.notForPublication=false},
  d=>{d.reviewed=true},
  d=>{delete d.translations.hi},
  d=>{d.translations.de.examples["pto-comparison-example"].paragraphs[0]=d.translations.de.examples["pto-comparison-example"].paragraphs[0].replace("80 kW","81 kW")},
  d=>{d.translations.de.examples["pto-comparison-example"].paragraphs[0]=d.translations.de.examples["pto-comparison-example"].paragraphs[0].replace("80 kW","80 PS")},
  d=>{d.translations.fr.examples["pto-speed-example"].paragraphs[1]+=" 540"},
  d=>{d.source["pto-speed-example"].heading.en="Different source"}
 ]){
  const d=draft();mutate(d);assert.throws(()=>verifyWorkedExampleDrafts(d,component));
 }
 assert.throws(()=>verifyWorkedExampleDrafts(draft(),component+"\n<!-- changed source -->"));
});
