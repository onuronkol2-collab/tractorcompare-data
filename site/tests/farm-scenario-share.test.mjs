import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {encodeFieldScenario,decodeFieldScenario} from "../src/lib/farm-scenario-share.mjs";
const example={area:10,unit:"ha",dailyHours:8,"a-width":3,"a-speed":6,"a-efficiency":75,"a-fuel":8,"b-width":4,"b-speed":6,"b-efficiency":75,"b-fuel":10};
test("field input link round trip; omit costs and unrelated data",()=>{
 const link=encodeFieldScenario({...example,price:12345,"a-other":99,"b-other":66,owner:"private"});
 assert.deepEqual(decodeFieldScenario(link),example);
 assert.doesNotMatch(link,/price|other|owner|12345/);
});
test("reject malformed, duplicate and missing fields",()=>{
 const link=encodeFieldScenario(example);
 for(const bad of [link+"&area=20",link+"&price=2",link.replace("area=10&",""),link.replace("area=10","area=NaN"),link.replace("unit=ha","unit=unknown"),link.replace("area=10","area=0"),link.replace("dailyHours=8","dailyHours=25"),link.replace("a-efficiency=75","a-efficiency=101"),"#other",link+"x".repeat(1025)])assert.equal(decodeFieldScenario(bad),null);
});
test("reject out of range on encode, preserve zero fuel and non-metric units",()=>{
 assert.throws(()=>encodeFieldScenario({...example,"a-width":0}),RangeError);
 const fields={...example,unit:"decare","a-fuel":0};
 assert.deepEqual(decodeFieldScenario(encodeFieldScenario(fields)),fields);
});

test("canonical shared data preserves small decimals and excludes financial values",()=>{
 const small={...example,area:0.0001,"a-width":0.01,"a-fuel":1e-7};
 assert.deepEqual(decodeFieldScenario(encodeFieldScenario(small)),small);
 assert.equal(decodeFieldScenario(encodeFieldScenario(example).replace("a-fuel=8","a-fuel=1e999")),null);
 assert.equal(decodeFieldScenario(encodeFieldScenario(example).replace("a-fuel=8","a-fuel=-1")),null);
});

test("comparison entry point uses locale-aware public links, without inferred model inputs",()=>{
 for(const path of ["TractorComparison.astro"]){
  const src=readFileSync(new URL("../src/components/"+path,import.meta.url),"utf8");
  assert.match(src,/data-field-scenario-entry href=\{localizedPath\(lang,"\/guides\/farm-cost-calculator\/"\)\+"#farm-scenarios"\}/);
  assert.match(src,/\{farmExtrasText\(lang\)\.scenario\}/);
 }
});

test("model detail remains untouched by this broad release cohort",()=>{
 const src=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 assert.doesNotMatch(src,/data-field-scenario-entry/);
});


test("shared inputs reject underflow instead of interpreting positive fuel as zero",()=>{
 const link=encodeFieldScenario(example);
 for(const encoded of ["1e-999","0.001e-999","1.0e-324"])assert.equal(decodeFieldScenario(link.replace("a-fuel=8","a-fuel="+encoded)),null);
 assert.deepEqual(decodeFieldScenario(link.replace("a-fuel=8","a-fuel=0e-999")),{...example,"a-fuel":0});
 const tiny={...example,"a-fuel":Number.MIN_VALUE};assert.deepEqual(decodeFieldScenario(encodeFieldScenario(tiny)),tiny);
});
