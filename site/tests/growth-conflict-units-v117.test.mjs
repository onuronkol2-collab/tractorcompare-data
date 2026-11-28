import test from "node:test";
import assert from "node:assert/strict";
import {OEM_SOURCE_CONFLICT_COPY,modelSourceDiscrepancies} from "../src/lib/manufacturer-conflicts.mjs";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
for(const locale of locales){
 test("MACH preserves original hp label in "+locale,()=>{
  const copy=OEM_SOURCE_CONFLICT_COPY[locale].mach;
  assert.match(copy,/74[.,]2\s*hp\b/i);
  assert.match(copy,/98\s*hp\b/i);
  assert.doesNotMatch(copy,/(?:74[.,]2|98)\s*(?:PS|ch|CV|л\.\s*с\.)/iu);
 });
}
test("MACH warning identity and source remain unchanged",()=>{
 const model={brand_name:"Antonio Carraro",model_name:"MACH 2 R",specifications:[{source_url:"https://www.antoniocarraro.it/en/catalogue/mach-2-r",spec_value:"74.2",unit:"hp"}]};
 for(const locale of locales){
  const issues=modelSourceDiscrepancies(model,locale);
  assert.equal(issues.length,1);
  assert.equal(issues[0].id,"mach-power");
  assert.deepEqual(issues[0].sourceUrls,["https://www.antoniocarraro.it/en/catalogue/mach-2-r"]);
 }
 assert.deepEqual(modelSourceDiscrepancies({...model,model_name:"Other"},"de"),[]);
});
