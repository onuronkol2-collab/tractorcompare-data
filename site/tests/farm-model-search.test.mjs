import test from "node:test";import assert from "node:assert/strict";import {matchingModelIndexes} from "../src/lib/farm-model-search.mjs";
test("literal accent-insensitive model search preserves exact variant rows",()=>{const names=["Başak 2075 · 4WD · Türkiye","Başak 2075 · 2WD · Türkiye","John Deere 5075E","三菱 MT"];assert.deepEqual(matchingModelIndexes(names,"basak 4wd"),[0]);assert.deepEqual(matchingModelIndexes(names,"5075e"),[2]);assert.deepEqual(matchingModelIndexes(names,"三菱"),[3]);assert.deepEqual(matchingModelIndexes(names,"["),[]);assert.deepEqual(matchingModelIndexes(names,""),[0,1,2,3]);assert.deepEqual(matchingModelIndexes(names,"x".repeat(121)),[]);});

test("search preserves Japanese voicing and Indic vowel distinctions while folding Latin accents",()=>{assert.deepEqual(matchingModelIndexes(["カ","ガ","क","कि","Başak"],"ガ"),[1]);assert.deepEqual(matchingModelIndexes(["क","कि"],"कि"),[1]);assert.deepEqual(matchingModelIndexes(["Başak"],"basak"),[0]);});


test("multi-token model search preserves exact indexes, missing rows and all empty-query results",()=>{
 const rows=["Başak 2075 4WD Türkiye","Başak 2075 2WD Türkiye","三菱 MT ガイド",undefined,"John Deere 5075E","John Deere 5075M"];
 assert.deepEqual(matchingModelIndexes(rows,"basak 2075 turkiye 4wd"),[0]);
 assert.deepEqual(matchingModelIndexes(rows,"john deere 5075"),[4,5]);
 assert.deepEqual(matchingModelIndexes(rows,"三菱 ガイド"),[2]);
 assert.deepEqual(matchingModelIndexes(rows,"john 4wd"),[]);
 assert.deepEqual(matchingModelIndexes(rows," "),[0,1,2,3,4,5]);
 const sparse=["model",,"model"];assert.deepEqual(matchingModelIndexes(sparse,""),[0,2]);
 assert.deepEqual(matchingModelIndexes(Array.from({length:1000},(_,i)=>i%2?"Başak 2075 4WD":"Başak 2075 2WD"),"basak 2075 4wd"),Array.from({length:500},(_,i)=>2*i+1));
});
