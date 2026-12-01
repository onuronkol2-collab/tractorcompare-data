import test from "node:test";
import assert from "node:assert/strict";
import {amountHundredths,validRecord,readRecords,accountSummary,MAX_RECORDS,selectAccountRows,accountSnapshotMatches,updateAccountRecord,accountsCSV} from "../src/lib/farm-accounts.mjs";
const a={id:"a",type:"cash",date:"2026-12-01",label:"Seed sale",kind:"income",currency:"TRY",amount:12345};
const h={id:"h",type:"harvest",date:"2026-12-01",label:"Wheat",area:2,kg:1000};
test("money precision, positive amounts and bounds",()=>{
 assert.equal(amountHundredths("123.45"),12345);assert.equal(amountHundredths("0.01"),1);assert.equal(amountHundredths(".01"),1);assert.equal(amountHundredths("999999999.99"),99999999999);
 for(const raw of ["0","-1","1.234","1e6","1000000000","Infinity",""])assert.equal(amountHundredths(raw),null);
});
test("cash totals never combine currencies and calendar filter is exact",()=>{
 const rows=[a,{...a,id:"b",kind:"expense",amount:345},{...a,id:"c",currency:"USD",amount:500},{...a,id:"d",date:"2025-12-31",amount:10000}];
 assert.deepEqual(accountSummary(rows,"2026").cash,[{currency:"TRY",income:12345,expense:345,net:12000},{currency:"USD",income:500,expense:0,net:500}]);
});
test("weighted crop yield and zero harvest",()=>{
 assert.deepEqual(accountSummary([h,{...h,id:"i",area:8,kg:2000},{...h,id:"j",label:"Barley",kg:0}]).harvest,[{crop:"Wheat",area:10,kg:3000,yield:300},{crop:"Barley",area:2,kg:0,yield:0}]);
});
test("storage rejects corruption, duplicates and invalid values",()=>{
 assert.deepEqual(readRecords(null),[]);assert.deepEqual(readRecords(JSON.stringify([a,h])),[a,h]);
 for(const r of [{...a,currency:"fake"},{...a,amount:1.5},{...a,date:"2026-02-30"},{...h,area:0},{...h,kg:-1},{...h,label:"a\nb"}])assert.equal(validRecord(r),false);
 for(const raw of ["{",JSON.stringify([a,a]),JSON.stringify(Array.from({length:MAX_RECORDS+1},(_,i)=>({...a,id:String(i)})))])assert.throws(()=>readRecords(raw));
});

test("month, year and type filters compose without changing the source rows",()=>{
 const rows=[a,h,{...a,id:"b",date:"2025-12-01"},{...h,id:"c",date:"2026-01-01"}];
 assert.deepEqual(selectAccountRows(rows,"2026","12","cash"),[a]);
 assert.deepEqual(selectAccountRows(rows,"","12","harvest"),[h]);
 assert.equal(rows.length,4);
 for(const args of [["2026","13",""],["1899","",""],["","","unknown"]])assert.throws(()=>selectAccountRows(rows,...args));
});
test("updates preserve unrelated records and reject changed or removed snapshots",()=>{
 const patch={...a,label:"Updated sale",amount:500};
 assert.deepEqual(updateAccountRecord([a,h],a,patch),[patch,h]);
 assert.equal(accountSnapshotMatches([{...a,amount:1},h],a),false);
 assert.throws(()=>updateAccountRecord([h],a,patch));
 assert.throws(()=>updateAccountRecord([a,h],a,{...patch,id:"new"}));
 assert.throws(()=>updateAccountRecord([a,h],a,{...h,id:a.id}));
});
test("filtered CSV uses explicit units and neutralizes formulas in descriptions",()=>{
 const csv=accountsCSV(selectAccountRows([{...a,label:"=1+1"},h],"2026","12","cash"));
 assert.match(csv,/cash_amount_hundredths/);
 assert.match(csv,/"'=1\+1"/);
 assert.match(csv,/"12345"/);
 assert.doesNotMatch(csv,/Wheat/);
 assert.equal(csv.split("\r\n").length,2);
 assert.throws(()=>accountsCSV([a,a]));
});
