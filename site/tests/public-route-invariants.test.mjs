import test from "node:test";
import assert from "node:assert/strict";
import {readComparisonRoute,comparisonShareUrl,comparisonSourceEvidence,isPublishedSpecList} from "../src/lib/compare-display.mjs";
import {singleQueryValue,isPublicQueryText,cleanPublicSearchQuery} from "../src/lib/public-query-state.mjs";
import {formatResultCount,bindCommittedSearch} from "../src/lib/committed-search.mjs";

test("comparison route matrix preserves explicit distinct published selections without changing input",()=>{
 const ids=Object.freeze(["a","b","c"]);
 const choices=[[],[""],["a"],["b"],["c"],["unknown"],["a","a"],["a","b"]];
 const views=[[],["all"],["shared"],["different"],["unknown"],["shared","different"]];
 for(const left of choices)for(const right of choices)for(const view of views){
  const p=new URLSearchParams();
  for(const [key,values] of [["left",left],["right",right],["view",view]])for(const value of values)p.append(key,value);
  const original=p.toString(),route=readComparisonRoute(p,ids);
  const valid=values=>values.length===1&&ids.includes(values[0])?values[0]:null;
  const l=valid(left),r=valid(right);
  if(left.length||right.length){
   assert.equal(route.left,l||"");
   assert.equal(route.right,r&&r!==l?r:"");
   if(!route.left||!route.right)assert.equal(comparisonShareUrl("https://tractorvs.com/compare/",route.left,route.right),null);
  }else{
   assert.equal(route.left,ids[0]);assert.equal(route.right,ids[1]);
  }
  assert.equal(route.view,view.length===1&&["shared","different"].includes(view[0])?view[0]:"all");
  assert.equal(route.explicit,Boolean(left.length+right.length+view.length));
  assert.equal(p.toString(),original);
 }
 assert.deepEqual(ids,["a","b","c"]);
});

test("share links retain only the current pair and view in each of the ten supported locales",()=>{
 for(const locale of ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"]){
  const path=(locale==="en"?"/":"/"+locale+"/")+"compare/";
  for(const view of ["all","shared","different"]){
   const original="https://user:pass@preview.example"+path+"?q=old&token=private#secret";
   const u=new URL(comparisonShareUrl(original,"a","b",view));
   assert.equal(u.pathname,path);assert.equal(u.origin,"https://preview.example");
   assert.equal(u.username+u.password+u.hash,"");
   assert.deepEqual([...u.searchParams],[ ["left","a"],["right","b"],...(view==="all"?[]:[["view",view]]) ]);
  }
 }
 for(const raw of ["https://preview.example/forum/","https://preview.example//compare/","file:///compare/","javascript:alert(1)"])
  assert.equal(comparisonShareUrl(raw,"a","b"),null);
});

test("search route text rejects ambiguous and malformed values without losing valid scripts",()=>{
 for(const value of ["Basak 2075","\u4e2d\u56fd","\u0938\u094d\u0935\u0930\u093e\u091c","\u65e5\u672c","\u041c\u0422\u0417","\u{20000}"]){
  assert.equal(cleanPublicSearchQuery(" "+value+" "),value);
  assert.equal(singleQueryValue(new URLSearchParams({q:value}),"q",isPublicQueryText),value);
 }
 for(const value of [""," ","a".repeat(101),"abc\u0000","abc\u007f","abc\u0085","abc\uD800","abc\uDC00"]){
  assert.equal(isPublicQueryText(value),false);
  assert.equal(cleanPublicSearchQuery(value),"");
 }
 for(const value of ["q=LS&q=LS","q=LS&q=KIOTI","q=LS%00"])
  assert.equal(singleQueryValue(new URLSearchParams(value),"q",isPublicQueryText),"");
});

test("unsafe or unattributed comparison source values cannot acquire a verified display link",()=>{
 const url="https://example.org/manual.pdf";
 assert.deepEqual(comparisonSourceEvidence(url,false),{url,kind:"manufacturer"});
 assert.deepEqual(comparisonSourceEvidence(url,true),{url,kind:"independent"});
 for(const source of [null,"","http://example.org/manual.pdf","https://user:pass@example.org/manual.pdf","javascript:alert(1)","https://example.org/ma\nnual.pdf"])
  assert.equal(comparisonSourceEvidence(source,false),null);
 for(const flag of [undefined,null,"false","true",0,1,{}])assert.equal(comparisonSourceEvidence(url,flag),null);
 assert.equal(isPublishedSpecList([{key:"power",label:"Power",value:"75",source:url,independent:"false"}]),false);
});

test("localized result counts reuse formatters without returning a stale count",()=>{
 for(const [locale,tag] of [["en","en"],["tr","tr"],["zh","zh-Hans"],["hi","hi"],["pt-br","pt-BR"],["fr","fr"],["de","de"],["ru","ru"],["ja","ja"],["es","es"]]){
  const fmt=new Intl.NumberFormat(tag);
  for(const count of [0,1,1000,12345,0])assert.equal(formatResultCount("{visible}/{total}",count,12345,locale),fmt.format(count)+"/"+fmt.format(12345));
 }
 assert.equal(formatResultCount("Models",1,2,"en"),"Models");
 assert.throws(()=>formatResultCount("{visible}/{total}",3,2,"en"));
});

test("programmatic restoration and IME composition do not duplicate committed callbacks",()=>{
 const events=new Map(),calls=[];
 const input={value:"old",addEventListener(name,listener){events.set(name,listener);}};
 const fire=(name,event={})=>events.get(name)?.(event);
 const binding=bindCommittedSearch(input,value=>calls.push(value));
 fire("compositionstart");input.value="\u306b";fire("input",{isComposing:true});
 assert.equal(binding.value(),"old");assert.deepEqual(calls,[]);
 input.value="\u65e5\u672c";fire("compositionend");fire("input");
 assert.deepEqual(calls,["\u65e5\u672c"]);
 input.value="restored";binding.reset();fire("input");
 assert.equal(binding.value(),"restored");assert.equal(binding.isComposing(),false);
 assert.deepEqual(calls,["\u65e5\u672c"]);
});
