import test from "node:test";
import assert from "node:assert/strict";
import {modelCitation} from "../src/lib/model-citation.mjs";
test("canonical model citation is locale aware and encodes HTML",()=>{
 const c=modelCitation("/tr/tractors/sample-1/","A & B <test>");
 assert.equal(c.url,"https://tractorvs.com/tr/tractors/sample-1/");
 assert.equal(c.html,'<a href="https://tractorvs.com/tr/tractors/sample-1/">A &amp; B &lt;test&gt; — TractorVS</a>');
 assert.match(c.text,/https:\/\/tractorvs\.com\/tr\/tractors\/sample-1\/$/);
});
test("citation never accepts arbitrary URLs, parameters or private values",()=>{
 for(const p of ["https://example.org/tractors/a/","//example.org/tractors/a/","/tr/tractors/a/?x=1","/xx/tractors/a/","/tractors/../","/tractors/a/#private"])assert.throws(()=>modelCitation(p,"A"));
 assert.throws(()=>modelCitation("/tractors/a/","A\nB"));
});

import {wrapCardText} from "../src/lib/model-citation.mjs";
test("card text wraps without losing codepoints",()=>{
 const text="日本語 tractor & test";const lines=wrapCardText(text,s=>Array.from(s).length,5);assert.equal(lines.join(""),text);assert.ok(lines.every(s=>Array.from(s).length<=5));assert.throws(()=>wrapCardText(text,()=>1,0));
});
