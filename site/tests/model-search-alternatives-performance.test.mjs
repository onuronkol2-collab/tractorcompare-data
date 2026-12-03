import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileAlternativeModelSearch} from "../src/lib/model-search-alternatives.mjs";
import {matchesModelCode,compactModelCode} from "../src/lib/model-code-search.mjs";
import {hindiBrandQuery} from "../src/lib/hindi-brand-search.mjs";
import {normalizeModelSearch} from "../src/lib/farm-model-search.mjs";
import {catalogueSearchIndex,matchesCatalogueSearch,findTractorSuggestions} from "../src/lib/search.ts";
import {prepareComparisonSearch,selectComparisonMatches} from "../src/lib/comparison-selector-search.mjs";
const input=[["Landini","5-085","Europe"],["Landini","5085","India"],["Swaraj","724 XM Orchard","India"],["Swaraj","724 XM Orchard NT","India"],["Mahindra","OJA 2127","India"],["Sonalika","Tiger DI 30","India"],["Başak","2075 BK","Türkiye"],["三菱","MT 25","Japan"],["МТЗ","80.1","Belarus"],["TAFE","6028 M","Brazil"],["TAFE","6028 M","India"]];
const queryList=["","landini 5085","5085","landini 5.085","swaraj 724 xm orchard nt","स्वराज 724 xm ऑर्चर्ड nt","स्वराज 724 लाल","महिंद्रा ओजा 2127","सोनालिका टाइगर di 30","basak 2075","三菱 mt 25","мтз 801","tafe 6028m","tafe brasil","tafe भारत","unknown suffix","x".repeat(101)];
function formerAlternative(q,brand,code,target){
 if(matchesModelCode(q,brand,code))return "compact";
 const native=hindiBrandQuery(q,brand);
 return native!==null&&(native.split(/\s+/u).every(t=>target.includes(t))||matchesModelCode(native,brand,code))?"native":null;
}
test("one-query brand plans preserve every literal-independent alternative across repeated public models",()=>{
 const rows=Array.from({length:1100},(_,i)=>{
  const [brand,model,market]=input[i%input.length];
  return {brand:normalizeModelSearch(brand),code:compactModelCode(normalizeModelSearch(model)),target:normalizeModelSearch([brand,model,market].join(" "))};
 });
 for(const query of queryList){
  const q=normalizeModelSearch(query),matcher=compileAlternativeModelSearch(q);
  for(const {brand,code,target} of rows)assert.equal(matcher(brand,code,target),formerAlternative(q,brand,code,target),query);
 }
});
test("catalogue, home and comparison retain exact public identities and bounded ranking",()=>{
 const rows=input.map(([brand,model,market],i)=>({brand,model,market,variant:null,year:null,horsepower:null,specs:1,url:"/tractors/model-"+i+"/"}));
 const indexed=rows.map(row=>catalogueSearchIndex([row.brand,row.model,row.market].join(" "),row.brand,row.model,row.market));
 const compare=prepareComparisonSearch(rows.map((row,i)=>({id:String(i),brand:row.brand,modelName:row.model,title:row.brand+" "+row.model,variantFull:null,market:row.market,rawMarket:row.market,year:null})));
 for(const query of queryList.slice(1,-1)){
  const q=normalizeModelSearch(query),terms=q.split(/\s+/u).filter(Boolean),matcher=compileAlternativeModelSearch(q);
  const expected=indexed.flatMap((row,i)=>terms.every(term=>row.target.includes(term))||formerAlternative(q,row.brand,row.modelCode,row.target)!==null?[i]:[]);
  assert.deepEqual(indexed.flatMap((row,i)=>matchesCatalogueSearch(row,q,terms,matcher)?[i]:[]),expected,query);
  assert.deepEqual(findTractorSuggestions(rows,query,rows.length).map(row=>rows.indexOf(row)).sort((a,b)=>a-b),expected,query);
  assert.deepEqual(selectComparisonMatches(compare,query,rows.length).map(row=>row.index).sort((a,b)=>a-b),expected,query);
  const ranked=findTractorSuggestions(rows,query,rows.length);
  assert.deepEqual(findTractorSuggestions(rows,query,2),ranked.slice(0,2));
 }
 assert.deepEqual(findTractorSuggestions(rows,"landini 5085",2).map(row=>row.model),["5085","5-085"]);
 assert.deepEqual(selectComparisonMatches(compare,"landini 5085",2).map(row=>row.model.modelName),["5085","5-085"]);
});
test("query-plan lifetime remains local to each search",()=>{
 const lib=readFileSync(new URL("../src/lib/model-search-alternatives.mjs",import.meta.url),"utf8");
 assert.match(lib,/export function compileAlternativeModelSearch\(query\)\{[\s\S]*?const plans=new Map\(\)/);
 assert.doesNotMatch(lib,/localStorage|sessionStorage|fetch\(|sendBeacon|document\.cookie/);
 for(const file of ["search.ts","comparison-selector-search.mjs"]){
  const source=readFileSync(new URL("../src/lib/"+file,import.meta.url),"utf8");
  assert.match(source,/const alternativeSearch=compileAlternativeModelSearch\(q\);[\s\S]*?for\s*\(const/);
 }
});
