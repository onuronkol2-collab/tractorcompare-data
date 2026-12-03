import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {formatResultCount,bindCommittedSearch} from "../src/lib/committed-search.mjs";
import {LOCALE_TAGS} from "../src/lib/locales.ts";
for(const [locale,tag] of Object.entries(LOCALE_TAGS)){
 test(locale+" preserves both count values and localized display",()=>{
  const n=new Intl.NumberFormat(tag);
  assert.equal(formatResultCount("{visible} / {total}",1234,123456,locale),n.format(1234)+" / "+n.format(123456));
 });
}
function fixture(value=""){const handlers=new Map();return {input:{value,addEventListener(name,handler){handlers.set(name,handler);}},fire(name,event={}){handlers.get(name)?.(event);}};}
test("IME candidate is not committed or transferred to other filters until composition end",()=>{
 const f=fixture("old"),calls=[],b=bindCommittedSearch(f.input,v=>calls.push(v));
 f.fire("compositionstart");f.input.value="に";f.fire("input",{isComposing:true});f.input.value="日本";f.fire("input");
 assert.equal(b.value(),"old");assert.equal(b.isComposing(),true);assert.deepEqual(calls,[]);
 f.fire("compositionend");f.fire("input");assert.equal(b.value(),"日本");assert.equal(b.isComposing(),false);assert.deepEqual(calls,["日本"]);
});
test("ordinary typing, paste, clear, and programmatic reset are deterministic",()=>{
 const f=fixture(),calls=[],b=bindCommittedSearch(f.input,v=>calls.push(v));
 for(const q of ["J27","İtalya",""]){f.input.value=q;f.fire("input");}
 f.input.value="J27";b.reset();f.fire("input");assert.equal(b.value(),"J27");
 f.input.value="J28";f.fire("input");assert.deepEqual(calls,["J27","İtalya","","J28"]);
});
test("native event composition flag and repeated commit cannot publish unfinished text",()=>{
 const f=fixture(),calls=[],b=bindCommittedSearch(f.input,v=>calls.push(v));
 f.input.value="中";f.fire("input",{isComposing:true});assert.equal(b.value(),"");
 assert.equal(b.isComposing(),true);
 f.input.value="中国";f.fire("input");assert.equal(b.value(),"");assert.deepEqual(calls,[]);
 f.fire("compositionend");f.fire("input");assert.deepEqual(calls,["中国"]);assert.equal(b.isComposing(),false);
 f.input.value="未";f.fire("input",{isComposing:true});f.input.value="";b.reset();
 assert.equal(b.isComposing(),false);assert.equal(b.value(),"");
 f.fire("compositionend");assert.deepEqual(calls,["中国"]);
 f.input.value="next";f.fire("input");assert.deepEqual(calls,["中国","next"]);
});
test("invalid counts fail instead of inventing data",()=>{
 for(const [v,t] of [[-1,3],[4,3],[.5,3],[0,NaN]])assert.throws(()=>formatResultCount("{visible}/{total}",v,t,"en"));
 assert.equal(formatResultCount("{visible}/{total}",0,0,"tr"),"0/0");
});
test("all three production search surfaces share the same commit binding",()=>{
 const read=name=>readFileSync(new URL("../src/components/"+name+".astro",import.meta.url),"utf8");
 const cat=read("TractorCatalog"),editorial=read("EditorialHub"),compare=read("TractorComparison");
 assert.match(cat,/bindCommittedSearch\(search,/);assert.match(cat,/searchBinding\?\.value\(\)/);
 assert.match(cat,/formatResultCount\(filterCopy\.shown,/);
 assert.match(editorial,/bindCommittedSearch\(field,paint\)/);assert.match(editorial,/normalizeTractorQuery\(committed\.value\(\)\)/);
 assert.match(compare,/bindCommittedSearch\(input,paint\)/);assert.match(compare,/committed\.isComposing\(\)/);
});

test("fixed-locale formatter reuse preserves distinct locale and changing visible counts",()=>{
 for(const [locale,tag] of Object.entries(LOCALE_TAGS)){
  const format=new Intl.NumberFormat(tag);
  for(const count of [0,1,1000,0,12345]){
   assert.equal(formatResultCount("{visible}/{total}",count,12345,locale),format.format(count)+"/"+format.format(12345));
  }
 }
 assert.equal(formatResultCount("{visible}/{total}",1000,2000,"pt-BR"),new Intl.NumberFormat("pt-BR").format(1000)+"/"+new Intl.NumberFormat("pt-BR").format(2000));
 assert.equal(formatResultCount("Models",1,2,"en"),"Models");
});
