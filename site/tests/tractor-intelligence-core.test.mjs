// Prepared for the project's existing node --experimental-strip-types test runner.
// NOT executed during DEVAM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, investmentScenario } from '../src/lib/tractor-intelligence-core.ts';
import { intelligenceCopy, intelligenceNotices } from '../src/lib/tractor-intelligence-i18n.ts';
const metrics={power:{value:75},width:{value:1770},height:null,wheelbase:{value:2180}};
test('minimum power and maximum dimensions include exact threshold',()=>{
 assert.equal(classify(metrics,{power:75,width:1770}),'pass');
 assert.equal(classify(metrics,{power:76}),'fail');
 assert.equal(classify(metrics,{width:1769}),'fail');
});
test('unknown evidence and inactive filters never pass',()=>{
 assert.equal(classify(metrics,{}),'unknownEvidence');
 assert.equal(classify(metrics,{height:2600}),'unknownEvidence');
 assert.equal(classify(metrics,{height:2600,width:1700}),'fail');
 assert.equal(classify({...metrics,power:{value:NaN}},{power:75}),'unknownEvidence');
 assert.equal(classify({...metrics,width:{value:-10}},{width:1800}),'unknownEvidence');
});
test('invalid threshold is not a confirmed failure or success',()=>{
 for(const invalid of [NaN,Infinity,-1,0])assert.equal(classify(metrics,{power:76,width:invalid}),'unknownEvidence');
 assert.equal(classify(metrics,{unexpected:2}),'unknownEvidence');
});
test('two-job investment model and adverse scenario',()=>{
 const jobs=[{area:200,litresSavedPerHa:3},{area:200,litresSavedPerHa:1.2}];
 const r=investmentScenario(jobs,50,200000,20000);
 assert.equal(r.annualLitres,840);assert.equal(r.annualSavings,62000);
 assert.ok(Math.abs(r.payback-200000/62000)<1e-9);assert.equal(r.fiveYear,110000);
 const negative=investmentScenario([{area:200,litresSavedPerHa:-1}],50,200000,0);
 assert.equal(negative.payback,null);assert.equal(negative.annualSavings,-10000);
 assert.equal(investmentScenario(jobs,0,0,0).payback,null);
});
test('invalid and excessive scenario data rejected',()=>{
 assert.equal(investmentScenario([],50,200000,0),null);
 assert.equal(investmentScenario([{area:-1,litresSavedPerHa:1}],50,100,0),null);
 assert.equal(investmentScenario([{area:Infinity,litresSavedPerHa:1}],50,100,0),null);
 assert.equal(investmentScenario([{area:1,litresSavedPerHa:1}],-1,100,0),null);
 assert.equal(investmentScenario([{area:1,litresSavedPerHa:1}],50,1e16,0),null);
});
test('all ten locales have a complete UI and safety copy',()=>{
 for(const lang of ['en','tr','zh','hi','pt-br','fr','de','ru','ja','es']){
  const c=intelligenceCopy(lang);assert.equal(Object.keys(c).length,32);
  assert.ok(Object.values(c).every(v=>typeof v==='string'&&v.trim().length>0));
  assert.ok(Object.entries(intelligenceNotices(lang)).filter(([k])=>k!=='metrics').every(([,v])=>typeof v==='string'&&v.trim().length>0));
 }
});

test('localized table headings distinguish source measurements from threshold inputs',()=>{
 for(const lang of ['en','tr','zh','hi','pt-br','fr','de','ru','ja','es']){
  const {metrics}=intelligenceNotices(lang), c=intelligenceCopy(lang);
  assert.equal(Object.keys(metrics).length,4);
  for(const [key,value] of Object.entries(metrics)){assert.ok(value.trim());assert.notEqual(value,c[key]);}
 }
});
