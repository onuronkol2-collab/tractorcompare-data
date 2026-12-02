import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {partialBudget} from "../src/lib/partial-budget-v124.mjs";
import {partialBudgetTargets} from "../src/lib/partial-budget-sensitivity-v125.mjs";
import {buildPartialBudgetReport} from "../src/lib/partial-budget-report-v126.mjs";
const x={addedReturns:2000,reducedCosts:3000,addedCosts:4000,reducedReturns:500};
test("single assumption targets reconcile to zero or positive net change",()=>{
 const r=partialBudgetTargets(x);
 assert.deepEqual(r,{minAddedReturns:1500,minReducedCosts:2500,maxAddedCosts:4500});
 for(const [key,value] of [["addedReturns",r.minAddedReturns],["reducedCosts",r.minReducedCosts],["addedCosts",r.maxAddedCosts]])assert.equal(partialBudget({...x,[key]:value}).net,0);
 assert.equal(partialBudgetTargets({...x,reducedReturns:6000}).maxAddedCosts,null);
 assert.equal(partialBudgetTargets({...x,reducedCosts:10000}).minAddedReturns,0);
 assert.throws(()=>partialBudgetTargets({...x,addedCosts:Infinity}));
});
test("all ten reports include the same target assumptions and preserve previous report without extension",()=>{
 const json=file=>JSON.parse(readFileSync(new URL("../src/lib/"+file,import.meta.url),"utf8")),base=json("partial-budget-copy-v157.json"),copy=json("project-content-copy.json");
 for(const lang of Object.keys(copy)){
  const report=buildPartialBudgetReport(x,10,base[lang],lang,copy[lang]);
  assert.ok(report.includes(copy[lang].budgetTargetNote));assert.ok(report.includes(copy[lang].minAddedReturns));assert.ok(report.includes(copy[lang].maxAddedCosts));
  assert.ok(!buildPartialBudgetReport(x,10,base[lang],lang).includes(copy[lang].budgetTargets));
  assert.ok(buildPartialBudgetReport({...x,reducedReturns:6000},10,base[lang],lang,copy[lang]).includes(copy[lang].maxAddedCosts+": "+base[lang][20]));
 }
});
