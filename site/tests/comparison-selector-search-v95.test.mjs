import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareComparisonSearch,selectComparisonMatches} from '../src/lib/comparison-selector-search.mjs';
import {readFileSync} from 'node:fs';
const model=(brand,modelName,extra={})=>({brand,modelName,title:brand+' '+modelName,variantFull:null,market:null,rawMarket:null,year:null,...extra});
const rows=[model('Landini','5-085'),model('Landini','5085'),model('TAFE','6028 M',{market:'Brasil',rawMarket:'Brazil'}),model('TAFE','6028 M',{market:'Europe',rawMarket:'Europe',variantFull:'4WD',year:2026}),model('Swaraj','724 XM'),model('Swaraj','724 XM Orchard'),model('Swaraj','724 XM Orchard NT'),model('Mahindra','OJA 2127')];
const index=prepareComparisonSearch(rows);
const find=q=>selectComparisonMatches(index,q).map(x=>x.model);
test('literal spelling outranks compact alternate while both original IDs remain distinct',()=>assert.deepEqual(find('landini 5085'),[rows[1],rows[0]]));
test('separator spelling returns both real variants, never selects or merges a model',()=>assert.deepEqual(find('tafe 6028m'),[rows[2],rows[3]]));
test('exact market and year context searchable without changing displayed names',()=>{assert.deepEqual(find('tafe brasil'),[rows[2]]);assert.deepEqual(find('tafe europe 2026 4wd'),[rows[3]]);});
test('native brand matching retains suffixes and rejects unknown words',()=>{assert.deepEqual(find('स्वराज 724 xm ऑर्चर्ड nt'),[rows[6]]);assert.deepEqual(find('महिंद्रा ओजा 2127'),[rows[7]]);assert.deepEqual(find('स्वराज 724 लाल'),[]);});
test('bounded results retain deterministic tie order, no empty-list regressions',()=>{assert.equal(selectComparisonMatches(index,'',2).length,2);assert.deepEqual(selectComparisonMatches(index,'x'.repeat(101)),[]);assert.deepEqual(selectComparisonMatches(index,'',0),[]);});
test('actual selector keeps published IDs, visible context and native option selections',()=>{
 const source=readFileSync(new URL('../src/components/TractorComparison.astro',import.meta.url),'utf8');
 assert.match(source,/catalog\.tractors\.map/);assert.match(source,/brand:tractor\.brand_name, modelName:tractor\.model_name/);
 assert.match(source,/let searchIndex:ReturnType<typeof prepareComparisonSearch>\|null=null/);
 assert.match(source,/const getSearchIndex=\(\)=>searchIndex\?\?=prepareComparisonSearch\(models\)/);
 assert.match(source,/selectComparisonMatches\(getSearchIndex\(\),query,8\)/);
 assert.equal((source.match(/prepareComparisonSearch\(models\)/g)||[]).length,1);
 assert.ok(source.indexOf("selectComparisonMatches(getSearchIndex(),query,8)")>source.indexOf("const paint=(query:string)=>"));
 assert.match(source,/id: leftSelect\.options\[index\]\.value/);
 assert.match(source,/select\.value=model\.id/);
});

test('comparison search recognizes reviewed market aliases across all ten locales',()=>{
 const markets=[
  model('TAFE','6028 M',{market:'Brezilya',rawMarket:'Brazil'}),
  model('TAFE','6028 M',{market:'Hindistan',rawMarket:'India'}),
  model('TAFE','6028 M',{market:'Europe / UK 2025 manufacturer brochure',rawMarket:'Europe / UK 2025 manufacturer brochure'}),
  model('TAFE','6028 M',{market:null,rawMarket:null})
 ];
 const before=JSON.stringify(markets),indexed=prepareComparisonSearch(markets);
 const aliases=[['Brazil','Brezilya','巴西','ब्राज़ील','Brasil','Brésil','Brasilien','Бразилия','ブラジル'],['India','Hindistan','印度','भारत','Índia','Inde','Indien','Индия','インド']];
 for(const [i,labels] of aliases.entries())for(const label of labels){
  assert.deepEqual(selectComparisonMatches(indexed,'TAFE '+label).map(x=>x.model),[markets[i]],label);
 }
 assert.deepEqual(selectComparisonMatches(indexed,'TAFE UK 2025').map(x=>x.model),[markets[2]]);
 assert.deepEqual(selectComparisonMatches(indexed,'TAFE Avrupa'),[]);
 assert.equal(JSON.stringify(markets),before);
});
