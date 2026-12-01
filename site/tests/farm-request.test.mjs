import test from "node:test";
import assert from "node:assert/strict";
import {REQUEST_TYPES,requestDraft} from "../src/lib/farm-request.mjs";
import {readFileSync} from "node:fs";
const copy=JSON.parse(readFileSync(new URL("../src/lib/farm-request-copy.json",import.meta.url),"utf8"));
const x={kind:"buy",item:"Synthetic tractor",region:"",requirements:"User observations",budget:""};
test("all request types and locales",()=>{
 assert.equal(REQUEST_TYPES.length,14);assert.equal(Object.keys(copy).length,10);
 for(const c of Object.values(copy)){assert.deepEqual(Object.keys(c.types),REQUEST_TYPES);for(const kind of REQUEST_TYPES)assert.ok(requestDraft({...x,kind},c).includes(c.types[kind]))}
});
test("bounded local draft uses explicit inputs",()=>{
 const draft=requestDraft(x,copy.en);
 assert.match(draft,/Synthetic tractor/);assert.doesNotMatch(draft,/undefined/);
 for(const patch of [{kind:"unknown"},{item:" "},{requirements:" "},{budget:"x".repeat(161)}])assert.throws(()=>requestDraft({...x,...patch},copy.en));
});
