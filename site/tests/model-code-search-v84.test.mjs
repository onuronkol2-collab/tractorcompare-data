import test from 'node:test';
import assert from 'node:assert/strict';
import {compactModelCode,matchesModelCode} from '../src/lib/model-code-search.mjs';
import {findTractorSuggestions,normalizeTractorQuery} from '../src/lib/search.ts';
const match=(q,b,m)=>matchesModelCode(normalizeTractorQuery(q),normalizeTractorQuery(b),compactModelCode(normalizeTractorQuery(m)));
const item=(brand,model,variant=null)=>({brand,model,variant,market:null,engine:null,year:null,horsepower:null,specs:0,url:'/tractors/'+model+'/'});
test('observed separator variants match full model code without invented aliases',()=>{
 for(const q of ['Landini 5.085','Landini 5085','5 085'])assert.ok(match(q,'Landini','5-085'),q);
 assert.ok(match('TAFE 6028m','TAFE','6028 M'));
 assert.ok(match('TÜMOSAN 80 95','Tümosan','8095'));
 assert.equal(match('LS 27','LS Tractor','J27'),false);
 assert.equal(match('Landini 5 85','Landini','5-085'),false);
});
test('no dropped variant letters, wrong brand, unsupported punctuation or vague queries',()=>{
 for(const q of ['TAFE 6028','TAFE 6028 H','Other 6028M','6028/M','6028*','TAFE','6','6028M price','6028M<script>'])assert.equal(match(q,'TAFE','6028 M'),false,q);
 for(const q of ['abc','a1','5/085','5_085','-5085','x'.repeat(100)])assert.equal(compactModelCode(q),null,q);
});
test('literal result precedes separator fallback; every real colliding variant remains distinct',()=>{
 const literal=item('Landini','5085'), a=item('Landini','5-085','cab'), b=item('Landini','5-085','open');
 const result=findTractorSuggestions([a,b,literal,item('Other','5-085')],'Landini 5085',6);
 assert.equal(result[0],literal);assert.ok(result.includes(a)&&result.includes(b));assert.equal(result.length,3);
});
test('normalized cache invalidates when model changes; literal term search remains intact',()=>{
 const a=item('TAFE','6028 M'); a.engine='diesel';
 assert.equal(findTractorSuggestions([a],'TAFE 6028m').length,1);
 assert.equal(findTractorSuggestions([a],'diesel').length,1);
 a.model='6028 H';assert.equal(findTractorSuggestions([a],'TAFE 6028m').length,0);
});
test('empty and bounded suggestions preserve established contract',()=>{
 const a=item('Landini','5-085');assert.deepEqual(findTractorSuggestions([a],'',6),[]);
 assert.deepEqual(findTractorSuggestions([a],'5085',0),[]);
 assert.equal(findTractorSuggestions([a],'5085',1)[0],a);
});
test('home suggestions match native Hindi and translated recorded markets without borrowing model identity',()=>{
 const mahindra=item('Mahindra','OJA 2127');
 const india=item('TAFE','6028 M');india.market='India';
 const brazil=item('TAFE','6028 M');brazil.market='Brazil';
 const rows=[mahindra,india,brazil,item('Other','OJA 2127')];
 assert.deepEqual(findTractorSuggestions(rows,'महिंद्रा ओजा 2127'),[mahindra]);
 assert.deepEqual(findTractorSuggestions(rows,'TAFE Brasil'),[brazil]);
 assert.deepEqual(findTractorSuggestions(rows,'TAFE भारत'),[india]);
 assert.deepEqual(findTractorSuggestions(rows,'महिंद्रा ओजा 2127 लाल'),[]);
});
