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
