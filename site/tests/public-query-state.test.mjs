import test from "node:test";
import assert from "node:assert/strict";
import {singleQueryValue,isPublicQueryText,cleanPublicSearchQuery} from "../src/lib/public-query-state.mjs";
import {languageRouteSuffix} from "../src/lib/language-route-state.mjs";
import {normalizedFacetState} from "../src/lib/catalog-facets.mjs";
test("ambiguous repeated parameters cannot become an implicit visitor selection",()=>{
 const p=new URLSearchParams("q=LS&q=LS&country=TR&country=US&power=p51&power=p101&brand=QA&year=recent");
 assert.equal(singleQueryValue(p,"q"),"");assert.equal(singleQueryValue(p,"country"),"");
 assert.deepEqual(normalizedFacetState(p,["QA"]),{brand:"QA",power:"",year:"recent",market:"",sort:"brand"});
 assert.equal(languageRouteSuffix("/tractors/","?"+p),"?"+"brand=QA&year=recent");
});
test("valid public search text preserves ten-language scripts and complete supplementary characters",()=>{
 for(const q of ["Başak 2075","中国","स्वराज","日本","МТЗ","John Deere","𠀀"]){
  assert.equal(isPublicQueryText(q),true);
  assert.equal(cleanPublicSearchQuery(" "+q+" "),q);
  assert.equal(singleQueryValue(new URLSearchParams({q}),"q",isPublicQueryText),q);
 }
 for(const q of [""," ","a".repeat(101),"abc\u0000","abc\u007f","abc\u0085","abc\uD800","abc\uDC00"]){
  assert.equal(isPublicQueryText(q),false,JSON.stringify(q));
  assert.equal(cleanPublicSearchQuery(q),"");
 }
});
test("invalid comparison view and duplicate ID do not cross locale routes",()=>{
 const id="f0000000-0000-4000-8000-000000000001";
 assert.equal(languageRouteSuffix("/compare/","?left="+id+"&left="+id+"&right="+id+"&view=shared&view=different"),"?right="+id);
});
