// V141–V156 TEST: exact manufacturer documents and comparison CSV regression.
import test from 'node:test';
import assert from 'node:assert/strict';
import {officialManufacturerSourceUrl} from '../src/lib/catalog.ts';
import {comparisonEvidenceCsv} from '../src/lib/comparison-evidence-export.mjs';
const candidates=[
 ['Deutz-Fahr','https://www.deutz-fahr.com/media/5D_Keyline_Faz_5_TRK.pdf'],
 ['Bobcat','https://www.bobcat.com/na/en/equipment/tractors/compact-tractors/2000-platform-compact-tractors/ct2035'],
 ['Bobcat','https://www.bobcat.com/na/en/equipment/tractors/compact-tractors/4000-platform-compact-tractors/ct4058'],
 ['IRUM','https://www.irum.ro/lista-de-utilaje/tagro-102/'],
 ['Solis','https://www.yanmar.com/tr/agri/products/solis_tractor/s50/']
];
for(const [brand,url] of candidates){
 const spec={source_url:url,source_type:'manufacturer_specification',evidence_text:'Reviewed model-specific manufacturer table',verified_at:'2026-11-27T12:00:00Z'};
 test(brand+' exact '+url,()=>assert.equal(officialManufacturerSourceUrl(spec,brand),url));
 test(brand+' normalized '+url,()=>assert.equal(officialManufacturerSourceUrl(spec,' '+brand.toUpperCase()+' '),url));
 for(const [label,change,other] of [
  ['wrong brand',{},'Unknown'],['query mutation',{source_url:url+'?x=1'},brand],
  ['other path',{source_url:new URL('/unreviewed',url).href},brand],['missing evidence',{evidence_text:' '},brand],
  ['missing date',{verified_at:null},brand],['invalid date',{verified_at:'not a date'},brand],
  ['HTTP',{source_url:url.replace('https:','http:')},brand],['credentials',{source_url:url.replace('https://','https://user@')},brand],
  ['nondefault port',{source_url:url.replace(/^https:\/\/([^/]+)/,'https://$1:8443')},brand],
  ['lookalike host',{source_url:url.replace(/^https:\/\/([^/]+)/,'https://$1.example.org')},brand],
  ['unknown type',{source_type:'unknown'},brand]
 ])test(brand+' '+url+' reject '+label,()=>assert.equal(officialManufacturerSourceUrl({...spec,...change},other),null));
}
const m=(id)=>({id,title:id,url:'/tractors/'+id+'/',brand:'Brand',modelName:id,variantFull:null,rawMarket:null,year:null});
const s=(value='10')=>({key:'power',value,source:'https://example.org/spec'});
const data=()=>({locale:'en',view:'all',models:[m('left'),m('right')],rows:[{key:'power',label:'Power',left:[s()],right:[s()]}]});
test('retains existing header and two rows',()=>{const csv=comparisonEvidenceCsv(data());assert.ok(csv.startsWith('\uFEFF"locale","view","side","model_id"'));assert.equal(csv.trimEnd().split('\r\n').length,3);});
for(const value of ['\u200b=1+1','\u202e@SUM(1)','＝1+1'])test('neutralizes '+JSON.stringify(value),()=>{const d=data();d.rows[0].left=[s(value)];assert.ok(comparisonEvidenceCsv(d).includes('"\''+value+'"'));});
test('rejects blank values',()=>{const d=data();d.rows[0].left=[s('  ')];assert.throws(()=>comparisonEvidenceCsv(d));});
test('rejects empty row',()=>{const d=data();d.rows[0].left=[];d.rows[0].right=[];assert.throws(()=>comparisonEvidenceCsv(d));});
test('rejects one-sided shared row',()=>{const d=data();d.view='shared';d.rows[0].right=[];assert.throws(()=>comparisonEvidenceCsv(d));});
test('permits legitimately missing all-view side',()=>{const d=data();d.rows[0].right=[];assert.ok(comparisonEvidenceCsv(d).includes('"not_published"'));});
test('rejects model URL with raw control',()=>{const d=data();d.models[0].url='/tractors/le\nft/';assert.throws(()=>comparisonEvidenceCsv(d));});
test('does not normalize a control-containing source into a trusted source',()=>{const d=data();d.rows[0].left[0].source='https://exam\nple.org/spec';assert.ok(comparisonEvidenceCsv(d).includes('"unconfirmed"'));});
