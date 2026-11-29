import test from "node:test";
import assert from "node:assert/strict";
import {LOCALES} from "../src/lib/locales.ts";
import {researchText} from "../src/lib/research-i18n.ts";
import {RESEARCH_KEY,RESEARCH_LIMITS,normalizeResearch,toggleFavorite,rememberModel,saveComparison,removeComparison,availableResearch,readResearch,writeResearch} from "../src/lib/research-state.mjs";
test("favorites and viewing history are unique, recent-first and bounded",()=>{
 let s=normalizeResearch(null);
 for(let i=0;i<100;i++){s=toggleFavorite(s,"m"+i);s=rememberModel(s,"m"+i);}
 assert.equal(s.favorites.length,RESEARCH_LIMITS.favorites);
 assert.equal(s.recent.length,RESEARCH_LIMITS.recent);
 assert.equal(s.recent[0],"m99");
 s=rememberModel(s,"m98");assert.deepEqual(s.recent.slice(0,2),["m98","m99"]);
 s=toggleFavorite(s,"m99");assert.ok(!s.favorites.includes("m99"));
});
test("stored comparisons preserve order and view without duplicates",()=>{
 let s=saveComparison(null,{left:"a",right:"b",view:"shared"});
 s=saveComparison(s,{left:"a",right:"b",view:"shared"});
 s=saveComparison(s,{left:"b",right:"a",view:"different"});
 s=saveComparison(s,{left:"a",right:"a",view:"all"});
 assert.equal(s.comparisons.length,2);
 assert.deepEqual(removeComparison(s,s.comparisons[0]).comparisons,[{left:"a",right:"b",view:"shared"}]);
});
test("malformed and unpublished entries are never exposed or made into links",()=>{
 const s=normalizeResearch({favorites:["a","a","javascript:alert(1)",{},null,"missing"],recent:["a"],comparisons:[
 {left:"a",right:"missing",view:"all"},{left:"a",right:"b",view:"all"},{left:"a",right:"b",view:"bad"}]});
 assert.deepEqual(availableResearch(s,new Set(["a","b"])),{favorites:["a"],recent:["a"],comparisons:[{left:"a",right:"b",view:"all"}]});
});
test("storage corruption and blocked writes are handled without storing unrelated data",()=>{
 const storage=new Map();
 const adapter={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
 storage.set(RESEARCH_KEY,"not JSON");assert.deepEqual(readResearch(adapter),normalizeResearch(null));
 writeResearch(adapter,{favorites:["a"],recent:[],comparisons:[],email:"never stored"});
 assert.deepEqual(readResearch(adapter),{favorites:["a"],recent:[],comparisons:[]});
 assert.throws(()=>writeResearch({getItem(){return null;},setItem(){throw Error("blocked")}},null),/blocked/);
});
test("all ten locales have complete research controls",()=>{
 for(const lang of LOCALES){const copy=researchText(lang);for(const key of Object.keys(researchText("en")))assert.ok(copy[key].trim(),lang+" "+key);}
});

test("viewing history is opt-in and disabling it clears history without deleting favorites or comparisons",async()=>{
 const {historyEnabled,setHistoryEnabled,rememberIfEnabled,HISTORY_KEY}=await import("../src/lib/research-state.mjs");
 const map=new Map(),storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
 const base=saveComparison(toggleFavorite(null,"a"),{left:"a",right:"b",view:"all"});
 assert.equal(historyEnabled(storage),false);
 assert.deepEqual(rememberIfEnabled(storage,base,"a").recent,[]);
 setHistoryEnabled(storage,true);assert.equal(map.get(HISTORY_KEY),"on");
 writeResearch(storage,rememberIfEnabled(storage,base,"a"));
 assert.deepEqual(readResearch(storage).recent,["a"]);
 setHistoryEnabled(storage,false);assert.equal(historyEnabled(storage),false);
 assert.deepEqual(readResearch(storage),base);
 assert.deepEqual(rememberIfEnabled(storage,base,"b").recent,[]);
});

test("revoked history cannot be read or persisted by a stale tab or resurrected on re-enable",async()=>{
 const {historyEnabled,setHistoryEnabled,HISTORY_KEY}=await import("../src/lib/research-state.mjs");
 const map=new Map(),storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
 const stale={favorites:["a"],recent:["old"],comparisons:[]};
 map.set(RESEARCH_KEY,JSON.stringify(stale));
 assert.deepEqual(readResearch(storage).recent,[]);
 setHistoryEnabled(storage,true);
 assert.equal(historyEnabled(storage),true);
 assert.deepEqual(readResearch(storage).recent,[]);
 writeResearch(storage,stale);assert.deepEqual(readResearch(storage).recent,["old"]);
 setHistoryEnabled(storage,false);
 writeResearch(storage,stale);assert.deepEqual(JSON.parse(map.get(RESEARCH_KEY)).recent,[]);
 assert.deepEqual(readResearch(storage).favorites,["a"]);
 map.set(HISTORY_KEY,"unknown");map.set(RESEARCH_KEY,JSON.stringify(stale));
 assert.deepEqual(readResearch(storage).recent,[]);
});


test("research links reject executable, external, malformed or unapproved destinations",async()=>{
 const {safeResearchHref}=await import("../src/lib/research-state.mjs");
 const origin="https://tractorvs.com";
 assert.equal(safeResearchHref(origin+"/tr/tractors/model-123/ ",origin,"model"),"/tr/tractors/model-123/");
 assert.equal(safeResearchHref("/ja/compare/?left=a&right=b&view=shared",origin,"compare"),"/ja/compare/?left=a&right=b&view=shared");
 for(const raw of ["javascript:alert(1)","data:text/html,x","//example.com/tractors/model/","https://tractorvs.com.evil.example/tractors/model/","https://user@tractorvs.com/tractors/model/","/tractors/model/?x=1","/tractors/model/#x","/tractors/%2f/","/login/"])assert.equal(safeResearchHref(raw,origin,"model"),null);
 for(const raw of ["/compare/?left=a&left=b","/compare/?right=a","/compare/?view=unknown","/compare/?left=javascript%3Aalert%281%29","/compare/?next=https%3A%2F%2Fevil.example","//evil.example/compare/?left=a"])assert.equal(safeResearchHref(raw,origin,"compare"),null);
});
