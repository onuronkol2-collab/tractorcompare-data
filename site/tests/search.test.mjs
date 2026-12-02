import test from "node:test";
import assert from "node:assert/strict";
import {catalogueSearchIndex,matchesCatalogueSearch,matchesTractorTerms, normalizeTractorQuery} from "../src/lib/search.ts";
test("Turkish and accented model searches find their official spellings",()=>{
  for(const [term,target] of [
    ["Basak","Başak"],["BAŞAK","Başak"],["TUMOSAN","Tümosan"],
    ["McCormick","McCormick"],["Citroen","Citroën"],
    ["TRAKTÖR","traktor"],
  ]) assert.equal(normalizeTractorQuery(term),normalizeTractorQuery(target));
});
test("Non-Latin scripts remain searchable and original names are not mutated",()=>{
  assert.equal(normalizeTractorQuery("トラクター"),"トラクター");
  assert.equal(normalizeTractorQuery("拖拉机"),"拖拉机");
  assert.equal(normalizeTractorQuery("Беларус"),"беларус");
});
test("Multiword model variants tolerate accents without changing digits",()=>{
  assert.ok(normalizeTractorQuery("Başak Traktör 2075 BK").includes(normalizeTractorQuery("Basak Traktor 2075")));
});

import {findTractorSuggestions} from "../src/lib/search.ts";
const sample = [
  {brand:"Belarus",model:"80.1",variant:"D-243",year:null,horsepower:81,specs:27,url:"/tr/tractors/belarus-80/"},
  {brand:"Belarus",model:"82.1",variant:"D-243",year:null,horsepower:81,specs:27,url:"/tr/tractors/belarus-82/"},
  {brand:"Başak Traktör",model:"2075 BK",variant:null,year:null,horsepower:75,specs:23,url:"/tr/tractors/basak/"},
  {brand:"McCormick",model:"X5.100",variant:"Stage V",year:null,horsepower:100,specs:37,url:"/tr/tractors/mccormick/"},
];
test("suggestions match published brand, model, and Turkish accent variants",()=>{
  assert.deepEqual(findTractorSuggestions(sample,"Belarus").map(x=>x.model),["80.1","82.1"]);
  assert.equal(findTractorSuggestions(sample,"Basak 2075")[0]?.model,"2075 BK");
  assert.equal(findTractorSuggestions(sample,"x5.100")[0]?.brand,"McCormick");
  assert.equal(findTractorSuggestions(sample,"Belarus 82")[0]?.model,"82.1");
});
test("suggestions prioritize exact matches and respect cap",()=>{
  assert.equal(findTractorSuggestions(sample,"80.1")[0]?.model,"80.1");
  assert.equal(findTractorSuggestions(sample,"Belarus",1).length,1);
  assert.deepEqual(findTractorSuggestions(sample,"Belarus",0),[]);
});
test("empty and absent models return no phantom suggestions",()=>{
  assert.deepEqual(findTractorSuggestions(sample,""),[]);
  assert.deepEqual(findTractorSuggestions(sample,"    "),[]);
  assert.deepEqual(findTractorSuggestions(sample,"Fendt 9999"),[]);
});

test("catalog and home suggestions match separated model and variant terms in any order", () => {
  const model = {brand:"Agrale", model:"4125", variant:"Cargo", year:null, horsepower:null, specs:0, url:"/tractors/ag/"};
  const key = normalizeTractorQuery([model.brand,model.model,model.variant].join(" "));
  for (const [query, expected] of [["4125   Agrale",true], ["Agrale Cargo",true], ["Agrale 9999",false]]) {
    const terms = normalizeTractorQuery(query).split(/\s+/);
    assert.equal(matchesTractorTerms(key,terms),expected);
    assert.equal(findTractorSuggestions([model],query).length,Number(expected));
  }
  assert.ok(matchesTractorTerms(key,[]));
});

test("catalogue matches homepage search aliases without altering exact source identities",()=>{
 const fixture=(brand,model,variant=null,market=null,engine=null)=>({
   brand,model,variant,market,engine,year:null,horsepower:null,specs:0,url:"/tractors/example/"
 });
 const models=[
   fixture("Landini","5-085","cab","Europe"),
   fixture("Landini","5-085","open","Turkey"),
   fixture("Landini","5-085 PLUS"),
   fixture("Other","5-085"),
   fixture("Mahindra","OJA 2127",null,"India"),
   fixture("Other","OJA 2127",null,"India"),
   fixture("Swaraj","724 XM ORCHARD NT"),
   fixture("Swaraj","724 XM ORCHARD"),
   fixture("TAFE","6028 M",null,"Brazil"),
   fixture("TAFE","6028 M",null,"India"),
   fixture("TAFE","6028 H",null,"India"),
   fixture("Başak Traktör","2075 BK"),
   fixture("Demo","ガ"),
   fixture("Demo","カ"),
 ];
 const snapshot=JSON.stringify(models);
 const indexes=models.map(r=>catalogueSearchIndex([r.brand,r.model,r.variant||"",r.market||"",r.engine||""].join(" ").toLowerCase(),r.brand,r.model,r.market));
 const cases=[
  ["Landini 5085",[0,1]],["Landini 5.085",[0,1]],["5 085",[0,1,2,3]],
  // Preserve the existing literal token search; only compact fallback is exact.
  ["Landini 5 85",[0,1,2]],["Landini 585",[]],["Other 5085",[3]],["Landini 5085 price",[]],
  ["महिंद्रा ओजा 2127",[4]],["महिंद्रा ओजा 2127 लाल",[]],
  ["स्वराज 724 xm ऑर्चर्ड nt",[6]],["TAFE 6028m",[8,9]],
  ["TAFE Brasil",[8]],["TAFE भारत",[9,10]],["TAFE 6028M price",[]],
  ["Basak 2075",[11]],["ガ",[12]],["カ",[13]],
  ["Landini cab",[0]],["never exists",[]],
 ];
 for(const [q,expected] of cases){
  const normalized=normalizeTractorQuery(q);
  const terms=normalized.split(/\s+/).filter(Boolean);
  const actual=models.flatMap((_,i)=>matchesCatalogueSearch(indexes[i],normalized,terms)?[i]:[]);
  assert.deepEqual(actual,expected,q);
  const suggested=findTractorSuggestions(models,q,models.length).map(r=>models.indexOf(r)).sort((a,b)=>a-b);
  assert.deepEqual(actual,suggested,q+" homepage parity");
 }
 assert.ok(indexes.every(index=>matchesCatalogueSearch(index,"",[])));
 assert.equal(JSON.stringify(models),snapshot,"Search must not rewrite published model fields");
});
