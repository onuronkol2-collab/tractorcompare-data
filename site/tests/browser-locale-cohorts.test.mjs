import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {partitionTenLocales,TEN_LOCALES} from "../e2e/support/locale-test-cohorts.mjs";
test("five small independent cohorts preserve exactly every site locale and their order",()=>{
 const groups=partitionTenLocales(TEN_LOCALES);
 assert.deepEqual(groups.flat(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]);
 assert.deepEqual(groups.map(g=>g.length),[2,2,2,2,2]);
 const paired=TEN_LOCALES.map(lang=>[lang,lang==="zh"?"zh-Hans":lang==="pt-br"?"pt-BR":lang]);
 const actual=partitionTenLocales(paired,row=>row[0]).flat();
 assert.deepEqual(actual,paired);
 assert.equal(actual.find(row=>row[0]==="zh")[1],"zh-Hans");
 assert.equal(actual.find(row=>row[0]==="pt-br")[1],"pt-BR");
});
test("locale omission, duplication, unknown identity or invalid input cannot silently reduce coverage",()=>{
 for(const rows of [TEN_LOCALES.slice(1),[...TEN_LOCALES.slice(0,9),"en"],[...TEN_LOCALES.slice(0,9),"xx"],null])assert.throws(()=>partitionTenLocales(rows),/locale/i);
 assert.throws(()=>partitionTenLocales(TEN_LOCALES,null),/locale/i);
});
test("independent locale smoke cases use validated cohorts; stateful cross-language tests stay separate",()=>{
 const read=name=>readFileSync(new URL("../e2e/"+name+".spec.mjs",import.meta.url),"utf8");
 const editorial=read("editorial-hub"),farm=read("farm-planner-and-field-log"),equipment=read("equipment-reference"),share=read("field-scenario-share");
 assert.ok(editorial.includes("partitionTenLocales(articleHubLocaleCases,hubLocale)"));
 assert.equal((editorial.match(/partitionTenLocales\(TEN_LOCALES\)/g)||[]).length,2);
 assert.ok(farm.includes("partitionTenLocales(locales)"));
 assert.ok(equipment.includes("partitionTenLocales(TEN_LOCALES)"));
 assert.ok(share.includes("all ten locale share imports preserve numeric conditions and omit costs"));
 assert.ok(share.includes("new shared hash in a marked page resets the previously entered costs and results"));
 assert.ok(editorial.includes("all published article links and coverage remain accessible without JavaScript"));
});
