import test from "node:test";
import assert from "node:assert/strict";
import {amountHundredths,validRecord,readRecords,accountSummary,MAX_RECORDS} from "../src/lib/farm-accounts.mjs";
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
