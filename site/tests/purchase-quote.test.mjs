import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {comparePurchaseQuotes,quoteHundredths,purchaseQuoteReport,purchaseQuotePlanning} from "../src/lib/purchase-quote.mjs";
const copy=JSON.parse(readFileSync(new URL("../src/lib/purchase-quote-copy.json",import.meta.url),"utf8"));
const buyer=JSON.parse(readFileSync(new URL("../src/lib/purchase-journey-copy.json",import.meta.url),"utf8"));
const x={context:"Synthetic equivalent offers",currency:"TRY",sameScope:true,a:{date:"2026-12-01",expiry:"2026-12-10",price:"100000.10",charges:"10000.20",credit:"20000.30"},b:{date:"2026-12-02",expiry:"",price:"105000.00",charges:"5000.00",credit:"15000.00"}};
test("written purchase offers distinguish gross and net with exact decimal arithmetic",()=>{
 const out=comparePurchaseQuotes(x);
 assert.equal(out.offers[0].gross,11000030);assert.equal(out.offers[0].net,9000000);
 assert.equal(out.offers[1].gross,11000000);assert.equal(out.offers[1].net,9500000);
 assert.equal(out.grossDifference,-30);assert.equal(out.netDifference,500000);
 assert.equal(quoteHundredths("0.01"),1);assert.equal(quoteHundredths(".1"),10);assert.equal(quoteHundredths("0"),0);assert.equal(quoteHundredths("999999999999.99"),99999999999999);
 for(const bad of [null,"","-1","1e5","1.001","1000000000000","NaN"," 1","1,23","1\n","1\r","1\t"])assert.throws(()=>quoteHundredths(bad));
});
test("quotes require comparable scope, real dates, explicit charges and bounded credit",()=>{
 for(const patch of [{sameScope:false},{currency:"TRY "},{currency:"TRY\n"},{currency:"USD/EUR"},{context:" "},{context:"a\nb"},{a:{...x.a,expiry:"2026-11-30"}},{a:{...x.a,date:"2026-02-30"}},{a:{...x.a,charges:""}},{a:{...x.a,credit:"120000"}},{a:{...x.a,price:"0"}}])assert.throws(()=>comparePurchaseQuotes({...x,...patch}));
});
test("ten localized purchase tools have complete messages, accurate scope and reports",()=>{
 const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
 for(const c of [copy,buyer]){assert.deepEqual(Object.keys(c).sort(),[...locales].sort());for(const row of Object.values(c)){assert.deepEqual(Object.keys(row).sort(),Object.keys(c.en).sort());assert.ok(Object.entries(row).every(([key,s])=>key==="questions"?s&&typeof s==="object"&&Object.keys(s).length===8&&Object.values(s).every(q=>typeof q==="string"&&q.trim()):typeof s==="string"&&s.trim()))}}
 for(const lang of locales){
  const report=purchaseQuoteReport(x,copy[lang],n=>n.toFixed(2));
  assert.ok(report.includes(copy[lang].note));assert.ok(report.includes(copy[lang].checkTerms));assert.ok(report.includes("90000.00 TRY"));assert.ok(report.includes("95000.00 TRY"));assert.ok(report.includes("2026-12-10"));
  assert.equal(buyer[lang].checked.split("{done}").length,2);assert.equal(buyer[lang].checked.split("{total}").length,2);
 }
});

test("cash reserve is separated from purchase cost and exposes signed shortfalls without financing assumptions",()=>{
 const r=purchaseQuotePlanning({...x,budget:"100000",reserve:"7000"});
 assert.deepEqual(r.cash,{budget:10000000,reserve:700000,available:9300000,remaining:[300000,-200000]});
 assert.equal(r.netDifference,500000);
 assert.equal(purchaseQuotePlanning(x).cash,null);
 assert.deepEqual(purchaseQuotePlanning({...x,budget:"0",reserve:"0"}).cash.remaining,[-9000000,-9500000]);
 assert.deepEqual(purchaseQuotePlanning({...x,budget:"10",reserve:"20"}).cash.remaining,[-9001000,-9501000]);
 for(const extra of [{budget:"1"},{reserve:"1"},{budget:"",reserve:"0"},{budget:"-1",reserve:"0"},{budget:"0",reserve:"Infinity"}])assert.throws(()=>purchaseQuotePlanning({...x,...extra}));
});
test("written quote date status is based only on entered dates, inclusive on expiry",()=>{
 assert.equal(purchaseQuotePlanning(x).dates,null);
 assert.deepEqual(purchaseQuotePlanning({...x,checkDate:"2026-11-30"}).dates,["notStarted","notStarted"]);
 assert.deepEqual(purchaseQuotePlanning({...x,checkDate:"2026-12-10"}).dates,["withinDates","expiryUnknown"]);
 assert.deepEqual(purchaseQuotePlanning({...x,checkDate:"2026-12-11"}).dates,["expired","expiryUnknown"]);
 assert.throws(()=>purchaseQuotePlanning({...x,checkDate:"2026-02-30"}));
 for(const c of Object.values(copy)){
  const report=purchaseQuoteReport({...x,budget:"100000",reserve:"7000",checkDate:"2026-12-11"},c,n=>n.toFixed(2));
  assert.ok(report.includes(c.cashNote));assert.ok(report.includes(c.dateNote));assert.ok(report.includes(c.expired));assert.ok(report.includes(c.expiryUnknown));assert.ok(report.includes("-2000.00 TRY"));
 }
});

test("itemized B minus A differences reconcile exactly to net and parity reduction",()=>{
 const r=comparePurchaseQuotes(x);
 assert.deepEqual(r.differences,{price:499990,charges:-500020,credit:-500030,gross:-30,net:500000});
 assert.equal(r.differences.price+r.differences.charges-r.differences.credit,r.netDifference);
 assert.deepEqual(r.netParity,{side:"b",reduction:500000});
 assert.deepEqual(comparePurchaseQuotes({...x,a:x.b,b:x.a}).netParity,{side:"a",reduction:500000});
 assert.equal(comparePurchaseQuotes({...x,b:x.a}).netParity,null);
 const huge={...x,a:{...x.a,price:"999999999999.99",charges:"999999999999.99",credit:"0"},b:{...x.b,price:"0.01",charges:"0",credit:"0.01"}};
 assert.deepEqual(comparePurchaseQuotes(huge).netParity,{side:"a",reduction:199999999999998});
 for(const c of Object.values(copy)){
  const report=purchaseQuoteReport(x,c,n=>n.toFixed(2));
  assert.ok(report.includes(c.parityHeading));assert.ok(report.includes(c.parityNote));assert.ok(report.includes(c.offerB+": 5000.00 TRY"));
  assert.ok(purchaseQuoteReport({...x,b:x.a},c,n=>n.toFixed(2)).includes(c.parityEqual));
 }
});
test("visible offer breakdown and report use the same exact difference keys",()=>{
 const markup=readFileSync(new URL("../src/components/PurchaseQuoteComparison.astro",import.meta.url),"utf8");
 const client=readFileSync(new URL("../src/lib/purchase-quote-client.mjs",import.meta.url),"utf8");
 assert.ok(markup.includes('["price","charges","credit","gross","net"] as const'));
 assert.ok(client.includes("out.differences[key]"));assert.ok(client.includes('parity.textContent=""'));
});
