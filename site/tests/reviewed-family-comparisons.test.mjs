// Authored during DEVAM. Run only in authorized TEST.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedFamilies,reviewedFamilyFor,reviewedFamilySearchDescription,reviewedFamilySourceUrl,reviewedFamilyDecisionNote} from '../src/lib/reviewed-family-comparisons.ts';
import {LOCALES} from '../src/lib/locales.ts';
const make=(family,m,index)=>({tractor_id:m.id,slug:`model-${index}`,brand_name:family.brand,model_name:m.name,variant:m.variant,market:family.market,model_year:null,specifications:[]});
test('every reviewed family has distinct full model identities and complete ten-locale copy',()=>{
 const all=reviewedFamilies.flatMap(f=>f.models.map(m=>m.id));
 assert.equal(all.length,new Set(all).size);
 for(const f of reviewedFamilies){
  assert.equal(Object.keys(f.copy).length,LOCALES.length);
  assert.ok(f.models.length>=2);
  for(const lang of LOCALES)assert.ok(f.copy[lang].every(s=>s.trim().length>0));
  for(const field of f.fields){assert.equal(field.label.length,LOCALES.length);assert.equal(field.values.length,f.models.length);}
 }
});
test('family panel refuses missing public evidence, changed market, and duplicate identity',()=>{
 const f=reviewedFamilies[0], models=f.models.map((m,i)=>make(f,m,i));
 assert.equal(reviewedFamilyFor(models[0],models),null);
 assert.equal(reviewedFamilyFor(models[0],[models[0],{...models[1],market:'Other'}]),null);
 assert.equal(reviewedFamilyFor(models[0],[...models,models[1]]),null);
});

test('source-reviewed Solis identities exclude Stage V; held STEYR candidate stays off',()=>{
 const solis=reviewedFamilies.find(f=>f.slug==='solis-s50');
 assert.equal(solis.models.length,2);assert.deepEqual(solis.models.map(m=>m.variant),['2WD','4WD']);
 const f=reviewedFamilies.find(f=>f.slug==='steyr-cervus');assert.equal(f.enabled,false);
 const models=f.models.map((m,i)=>make(f,m,i));assert.equal(reviewedFamilyFor(models[0],models),null);
});

test('metadata does not promise a hidden or unavailable family',()=>{
 const desc='Existing exact model description.';
 for(const lang of LOCALES){
   assert.equal(reviewedFamilySearchDescription(desc,null,lang),desc);
 }
 assert.notEqual(reviewedFamilies.find(f=>f.slug==='tafe-compact').enabled,false);
 assert.equal(reviewedFamilySourceUrl('https://tafetractors.com/en-tr/products/tafe-6020m-4wd'),'https://www.tafetractors.com/en-tr/products/tafe-6020m-4wd');
 assert.equal(reviewedFamilySourceUrl('https://tafetractors.com/other'),'https://tafetractors.com/other');
});

// Synthetic fixture: these are test-only data, not new catalogue records.
test('a complete exact-source family renders and changed facts fail closed',()=>{
 const f=reviewedFamilies.find(f=>f.slug==='ls-j27');
 const models=f.models.map((m,i)=>{
  const t=make(f,m,i);
  const spec=(key,value,unit)=>({spec_id:m.id+key,canonical_key:key,spec_name:key,spec_value:value,unit,measurement_standard:'J27 '+m.variant+' factory specification',rated_rpm:null,verified_at:'2026-11-29',source_url:f.sources[0],source_type:'official_product_page',evidence_text:'Synthetic regression fixture'});
  return {...t,specifications:[...f.fields.map(field=>spec(field.key,field.values[i],field.unit)),spec('transmission_type',i===0?'HST':'Mechanical',null)]};
 });
 assert.ok(reviewedFamilyFor(models[0],models));
 for(const patch of [{measurement_standard:'Other measurement'},{rated_rpm:2000},{source_url:'https://example.org/other'},{verified_at:null},{spec_value:'999'}]){
  const altered={...models[1],specifications:models[1].specifications.map((s,i)=>i===0?{...s,...patch}:s)};
  assert.equal(reviewedFamilyFor(models[0],[models[0],altered]),null);
 }
});

test("source-mismatched duplicate and changed transmission context block a family",()=>{
 const f=reviewedFamilies.find(f=>f.slug==="ls-j27");
 const models=f.models.map((m,i)=>{
  const spec=(key,value,unit)=>({spec_id:m.id+key,canonical_key:key,spec_name:key,spec_value:value,unit,measurement_standard:"J27 "+m.variant+" factory specification",rated_rpm:null,verified_at:"2026-11-29",source_url:f.sources[0],source_type:"official_product_page",evidence_text:"Synthetic fixture"});
  return {...make(f,m,i),specifications:[...f.fields.map(field=>spec(field.key,field.values[i],field.unit)),spec("transmission_type",i===0?"HST":"Mechanical",null)]};
 });
 assert.ok(reviewedFamilyFor(models[0],models));
 const changed={...models[1],specifications:models[1].specifications.map(s=>s.canonical_key==="transmission_type"?{...s,measurement_standard:"Different transmission configuration"}:s)};
 assert.equal(reviewedFamilyFor(models[0],[models[0],changed]),null);
 const extra={...models[1],specifications:[...models[1].specifications,{...models[1].specifications[0],spec_id:"extra-other-source",source_url:"https://www.lstractor.com/other"}]};
 assert.equal(reviewedFamilyFor(models[0],[models[0],extra]),null);
});

test("French, Spanish and Russian existing comparison cues are never repeated",()=>{
 // Only a truthy prepared panel is needed by this pure metadata formatter.
 for(const [lang,cue] of [["es","Compara modelos."],["fr","Comparez les modèles."],["ru","Сравните модели."]]){
  const description="Exact model. "+cue;
  assert.equal(reviewedFamilySearchDescription(description,{},lang),description);
 }
});

test("original family decision guidance has complete localized copy and does not appear for unreviewed families",()=>{
 for(const lang of LOCALES){
  assert.equal(reviewedFamilyDecisionNote(null,lang),null);
  for(const slug of ["ls-j27","tafe-compact","valtra-n"]){
   const note=reviewedFamilyDecisionNote({family:{slug}},lang);
   assert.ok(note.heading.trim().length>0&&note.question.trim().length>0&&note.answer.trim().length>0);
  }
  assert.equal(reviewedFamilyDecisionNote({family:{slug:"steyr-cervus"}},lang),null);
 }
});
