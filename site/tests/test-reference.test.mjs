import test from "node:test";
import assert from "node:assert/strict";
import {testReferences,testReferenceCsv} from "../src/lib/test-reference.mjs";
const s={id:"one",url:"https://example.org/test.pdf",kind:"independent_test"},a={id:"a",slug:"model-a",label:"Model A",sources:[s,s,{...s,id:"two"},{...s,id:"three",kind:"technical_report"},{...s,id:"four",url:"http://example.org/test.pdf"}]};
test("only explicit independent tests and distinct evidence IDs",()=>{
 const rows=testReferences([a,a,{...a,id:"b",slug:"model-b",label:"Model B",sources:[s]}]);
 assert.equal(rows.length,1);assert.equal(rows[0].count,3);assert.equal(rows[0].models.length,2);
 assert.match(testReferenceCsv(rows),/"https:\/\/example\.org\/test\.pdf",2,3$/);
});
test("empty records yield only CSV header",()=>assert.equal(testReferenceCsv(testReferences([])),"source_url,model_records,linked_technical_entries"));
