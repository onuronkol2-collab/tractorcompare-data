import test from "node:test";
import assert from "node:assert/strict";
import {knowledgeIndex,findKnowledge} from "../src/lib/knowledge-path.mjs";
test("only unique valid model slugs with reviewed answers",()=>{
 const rows=knowledgeIndex([{slug:"model-a",label:"Başak 2075",count:2},{slug:"model-a",label:"duplicate",count:1},{slug:"../bad",label:"bad",count:2},{slug:"model-b",label:"No answer",count:0}]);
 assert.equal(rows.length,1);assert.equal(findKnowledge(rows,"basak 2075").rows[0].slug,"model-a");assert.equal(findKnowledge(rows,"b").state,"minimum");assert.equal(findKnowledge(rows,"missing").state,"empty");
});
test("non-Latin search and bounded result count",()=>{
 const rows=knowledgeIndex(Array.from({length:25},(_,i)=>({slug:"a-"+i,label:"拖拉机 "+i,count:1})));
 const result=findKnowledge(rows,"拖拉机");assert.equal(result.count,25);assert.equal(result.rows.length,20);
});

test("exact model/slug first; compact model codes and reviewed native/market aliases are search only",()=>{
 const rows=knowledgeIndex([
 {slug:"landini-long",label:"A Landini 5 085 attachment",count:1},
 {slug:"landini-5085",label:"Landini 5-085 · Italy",brand:"Landini",model:"5-085",marketSearch:"Italy Italia İtalya",count:2},
 {slug:"mahindra-275",label:"Mahindra 275 DI",brand:"Mahindra",model:"275 DI",count:3}
 ]);
 assert.equal(findKnowledge(rows,"landini-5085").rows[0].slug,"landini-5085");
 assert.equal(findKnowledge(rows,"5085").rows[0].slug,"landini-5085");
 assert.equal(findKnowledge(rows,"İtalya").rows[0].slug,"landini-5085");
 assert.equal(findKnowledge(rows,"महिंद्रा 275 DI").rows[0].slug,"mahindra-275");
 assert.equal(findKnowledge(rows,"महिंद्रा 275 DI unknown").count,0);
 assert.equal(rows.find(r=>r.slug==="landini-5085").label,"Landini 5-085 · Italy");
});
test("pagination exposes every matching identity without duplicates",()=>{
 const rows=knowledgeIndex(Array.from({length:45},(_,i)=>({slug:"tractor-"+i,label:"Model "+String(i).padStart(2,"0"),count:1})));
 const pages=[1,2,3].map(p=>findKnowledge(rows,"model",p));
 assert.deepEqual(pages.map(p=>p.rows.length),[20,20,5]);assert.equal(pages[0].pages,3);
 assert.equal(new Set(pages.flatMap(p=>p.rows.map(r=>r.slug))).size,45);
 assert.equal(findKnowledge(rows,"model",99).page,3);assert.equal(findKnowledge(rows,"model",-1).page,1);
});

test("source-specific answer browsing preserves exact search, reviewed counts, pagination and unknown data",()=>{
 const rows=knowledgeIndex([
  {slug:"model-a",label:"Model A",count:3,sources:{manufacturer:2,independent:1}},
  {slug:"model-b",label:"Model B",count:1,sources:{manufacturer:1,independent:0}},
  {slug:"model-c",label:"Model C",count:1,sources:{manufacturer:0,independent:1}},
  {slug:"model-d",label:"Model D",count:2,sources:{manufacturer:0,independent:1}},
  {slug:"model-e",label:"Model E",count:1}
 ]);
 assert.deepEqual(findKnowledge(rows,"",1,"manufacturer").rows.map(r=>r.slug),["model-a","model-b"]);
 assert.deepEqual(findKnowledge(rows,"model",1,"independent").rows.map(r=>r.slug),["model-a","model-c"]);
 assert.equal(findKnowledge(rows,"model b",1,"independent").count,0);
 assert.equal(findKnowledge(rows,"",1,"").state,"minimum");
 assert.equal(findKnowledge(rows,"m",1,"independent").state,"minimum");
 assert.equal(findKnowledge(rows,"model",1,"unknown").state,"minimum");
 assert.equal(rows.find(r=>r.slug==="model-d").sources,undefined);
 assert.equal(findKnowledge(rows,"model").count,5);
});
