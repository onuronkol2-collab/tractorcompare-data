import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {comparePurchaseQuotes,quoteHundredths,purchaseQuoteReport} from "../src/lib/purchase-quote.mjs";
const copy=JSON.parse(readFileSync(new URL("../src/lib/purchase-quote-copy.json",import.meta.url),"utf8"));
const buyer=JSON.parse(readFileSync(new URL("../src/lib/purchase-journey-copy.json",import.meta.url),"utf8"));
const x={context:"Synthetic equivalent offers",currency:"TRY",sameScope:true,a:{date:"2026-12-01",expiry:"2026-12-10",price:"100000.10",charges:"10000.20",credit:"20000.30"},b:{date:"2026-12-02",expiry:"",price:"105000.00",charges:"5000.00",credit:"15000.00"}};
test("written purchase offers distinguish gross and net with exact decimal arithmetic",()=>{
 const out=comparePurchaseQuotes(x);
 assert.equal(out.offers[0].gross,11000030);assert.equal(out.offers[0].net,9000000);
 assert.equal(out.offers[1].gross,11000000);assert.equal(out.offers[1].net,9500000);
 assert.equal(out.grossDifference,-30);assert.equal(out.netDifference,500000);
 assert.equal(quoteHundredths("0.01"),1);assert.equal(quoteHundredths(".1"),10);assert.equal(quoteHundredths("0"),0);assert.equal(quoteHundredths("999999999999.99"),99999999999999);
 for(const bad of [null,"","-1","1e5","1.001","1000000000000","NaN"," 1","1,23"])assert.throws(()=>quoteHundredths(bad));
});
test("quotes require comparable scope, real dates, explicit charges and bounded credit",()=>{
 for(const patch of [{sameScope:false},{currency:"TRY "},{currency:"USD/EUR"},{context:" "},{context:"a\nb"},{a:{...x.a,expiry:"2026-11-30"}},{a:{...x.a,date:"2026-02-30"}},{a:{...x.a,charges:""}},{a:{...x.a,credit:"120000"}},{a:{...x.a,price:"0"}}])assert.throws(()=>comparePurchaseQuotes({...x,...patch}));
});
test("ten localized purchase tools have complete messages, accurate scope and reports",()=>{
 const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
 for(const c of [copy,buyer]){assert.deepEqual(Object.keys(c).sort(),[...locales].sort());for(const row of Object.values(c)){assert.deepEqual(Object.keys(row).sort(),Object.keys(c.en).sort());assert.ok(Object.values(row).every(s=>typeof s==="string"&&s.trim()))}}
 for(const lang of locales){
  const report=purchaseQuoteReport(x,copy[lang],n=>n.toFixed(2));
  assert.ok(report.includes(copy[lang].note));assert.ok(report.includes(copy[lang].checkTerms));assert.ok(report.includes("90000.00 TRY"));assert.ok(report.includes("95000.00 TRY"));assert.ok(report.includes("2026-12-10"));
  assert.equal(buyer[lang].checked.split("{done}").length,2);assert.equal(buyer[lang].checked.split("{total}").length,2);
 }
});
