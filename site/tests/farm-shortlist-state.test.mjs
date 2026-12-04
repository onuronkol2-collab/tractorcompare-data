import test from "node:test";
import assert from "node:assert/strict";
import {SHORTLIST_KEY,readShortlistRaw,commitShortlist,resetInvalidShortlist,shortlistComparisonHref} from "../src/lib/farm-shortlist-state.mjs";
import {readFileSync} from "node:fs";
const a="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",b="11111111-2222-3333-4444-555555555555";
function storage(raw=null){return {raw,writes:0,getItem(key){assert.equal(key,SHORTLIST_KEY);return this.raw;},setItem(key,value){assert.equal(key,SHORTLIST_KEY);this.writes++;this.raw=value;}};}
test("saved unavailable model survives unrelated writes and can explicitly be removed",()=>{
 const store=storage('["old-model","available"]');
 const r=commitShortlist(store,store.raw,["old-model","available","new"]);
 assert.deepEqual(r.rows,["old-model","available","new"]);
 assert.deepEqual(commitShortlist(store,r.raw,["available","new"]).rows,["available","new"]);
});
test("stale storage never overwrites another tab's observed update",()=>{
 const store=storage('["old","new-from-other-tab"]');
 assert.equal(commitShortlist(store,'["old"]',["old","local"]),null);
 assert.equal(store.raw,'["old","new-from-other-tab"]');assert.equal(store.writes,0);
});
test("invalid storage and lossy normalization cannot be written over",()=>{
 const store=storage('["old"]');
 for(const raw of ["{","{}",'["https://evil.example"]'," ".repeat(8193)])assert.throws(()=>readShortlistRaw(raw));
 assert.throws(()=>commitShortlist(store,store.raw,["old","old"]));
 assert.equal(store.writes,0);assert.deepEqual(readShortlistRaw(null),[]);
});
test("comparison uses only two saved available distinct exact identities and a localized route",()=>{
 const ids=new Map([["one",a],["two",b],["duplicate",a.toUpperCase()]]);
 assert.equal(shortlistComparisonHref("/tr/compare/",["one","two","unavailable"],["one","two"],ids),"/tr/compare/?left="+a+"&right="+b);
 for(const choice of [["one"],["one","one"],["one","unavailable"],["one","duplicate"],["one","two","duplicate"]])assert.equal(shortlistComparisonHref("/tr/compare/",["one","two","unavailable","duplicate"],choice,ids),null);
 assert.equal(shortlistComparisonHref("/xx/compare/",["one","two"],["one","two"],ids),null);
 assert.equal(shortlistComparisonHref("/compare/",["one"],["one","two"],ids),null);
});
test("model context consumes collision-safe options and preserves unresolved local rows",()=>{
 const source=readFileSync(new URL("../src/components/FarmModelContext.astro",import.meta.url),"utf8");
 assert.ok(source.includes("unambiguousReviewModels(Array.from(select.options)"));
 assert.ok(source.includes("commitShortlist(localStorage,storageRaw,next)"));
 assert.ok(source.includes("items=readShortlistRaw(raw)"));
 assert.ok(source.includes('else label.textContent=slug+'));
 assert.ok(source.includes('window.addEventListener("storage"'));
});

test("explicit recovery can reset only the still-identical unreadable shortlist",()=>{
 const store=storage("{invalid");
 assert.throws(()=>resetInvalidShortlist(store,null));
 assert.throws(()=>resetInvalidShortlist(store,'["valid"]'));
 assert.equal(resetInvalidShortlist(store,"{other"),null);assert.equal(store.writes,0);
 assert.deepEqual(resetInvalidShortlist(store,"{invalid").rows,[]);assert.equal(store.raw,"[]");
 assert.equal(store.writes,1);
 assert.throws(()=>resetInvalidShortlist(store,"[]"));
 const changed=storage('["recovered-by-other-tab"]');
 assert.equal(resetInvalidShortlist(changed,"{invalid"),null);assert.equal(changed.writes,0);
});
