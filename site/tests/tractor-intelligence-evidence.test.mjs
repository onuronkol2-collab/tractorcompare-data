// Prepared during DEVAM; not executed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { passport, documentedMetric, researchMetric, documentedMarketGroups, exactVariants, evidenceDifferences } from '../src/lib/tractor-intelligence.ts';
const sample={id:'spec-1',key:'overall_width',value:'1770',unit:'mm',context:'OEM configuration A',rpm:null,verifiedAt:'2026-11-29T00:00:00Z',url:'https://example.org/source',provenance:'manufacturer'};
test('different units, contexts and unknown values fail closed',()=>{
 assert.equal(documentedMetric([sample],'width').value,1770);
 assert.equal(documentedMetric([sample,{...sample,unit:'in'}],'width'),null);
 assert.equal(documentedMetric([sample,{...sample,context:'OEM configuration B'}],'width'),null);
 assert.equal(documentedMetric([{...sample,context:null}],'width'),null);
 assert.equal(documentedMetric([{...sample,value:'0'}],'width'),null);
});
const make=(i,overrides={})=>({tractor_id:'id-'+i,slug:'model-'+i,brand_name:'Test',model_name:'Model',variant:'Variant '+i,market:'Türkiye',model_year:null,specifications:[],...overrides});
test('exact scope partitions preserve every model including unknown metrics',()=>{
 const models=Array.from({length:161},(_,i)=>make(i));
 const groups=documentedMarketGroups([...models,make(200,{market:'Turkey'})],'Türkiye');
 assert.deepEqual(groups.map(g=>g.length),[80,80,1]);
 assert.equal(new Set(groups.flat().map(t=>t.tractor_id)).size,161);
 assert.deepEqual(documentedMarketGroups([...models,models[0]],'Türkiye'),[]);
});
test('variant identity refuses duplicate slugs and different model year or market',()=>{
 const first=make(1), second=make(2);
 assert.deepEqual(exactVariants(first,[first,second]),[second]);
 assert.deepEqual(exactVariants(first,[first,{...second,market:'Turkey'}]),[]);
 assert.deepEqual(exactVariants(first,[first,{...second,model_year:2026}]),[]);
 assert.deepEqual(exactVariants(first,[first,{...second,slug:first.slug}]),[]);
});
test('different configurations remain distinct, identical context flags ambiguity',()=>{
 assert.equal(evidenceDifferences([sample,{...sample,value:'1780',context:'OEM configuration B'}])[0].ambiguous,false);
 assert.equal(evidenceDifferences([sample,{...sample,value:'1780'}])[0].ambiguous,true);
});

test('unapproved additional measurement prevents an affirmative research metric',()=>{
 const record=make(1,{specifications:[{spec_id:sample.id,canonical_key:sample.key,spec_value:sample.value},{spec_id:'unapproved',canonical_key:sample.key,spec_value:'1800'}]});
 assert.equal(researchMetric(record,[sample],'width'),null);
});

test('numeric formatting alone is not a technical discrepancy',()=>{
 assert.deepEqual(evidenceDifferences([sample,{...sample,value:'1770.0'}]),[]);
});

test("duplicate evidence identity, future dates and invalid RPM never produce a passport",()=>{
 const valid={spec_id:"a",canonical_key:"overall_width",spec_value:"1770",unit:"mm",measurement_standard:"Manufacturer specification",rated_rpm:null,verified_at:"2026-11-28T12:00:00Z",source_url:"https://www.lstractor.com/en/product/tractor/tractor_J",source_type:"official_product_page",evidence_text:"Synthetic fixture"};
 const t=make(1,{brand_name:"LS Tractor",specifications:[valid]});
 assert.equal(passport(t).length,1);
 assert.equal(passport({...t,specifications:[{...valid,verified_at:"2026-11-28 12:00:00+00"}]}).length,1);
 assert.deepEqual(passport({...t,specifications:[valid,{...valid,spec_value:"1800"}]}),[]);
 for(const patch of [{verified_at:"2099-01-01T00:00:00Z"},{verified_at:"2026-02-30T00:00:00Z"},{verified_at:"2026-11-28T24:00:00Z"},{verified_at:"2026-11-28T12:00:00"},{rated_rpm:-1},{spec_id:""}])assert.deepEqual(passport({...t,specifications:[{...valid,...patch}]}),[]);
});

test("explicit documented maximum-power keys do not equate boost or different measurement conditions",()=>{
 const row={...sample,unit:"kW",value:"141"};
 const ece={...row,key:"engine_max_power_ece_r120_kw",context:"ECE R120, maximum power"};
 const iso={...row,key:"engine_max_power_iso14396_kw",context:"ISO 14396"};
 const normal={...row,key:"manufacturer_engine_power_normal_max_kw",value:"42.5",context:"OEM technical specification; year unspecified; Maximum in normal mode; OEM rating standard unspecified",rpm:2100};
 assert.equal(documentedMetric([ece],"power").value,141);
 assert.equal(documentedMetric([iso],"power").value,141);
 assert.equal(documentedMetric([normal],"power").value,42.5);
 for(const altered of [{...ece,context:"Unknown measurement"},{...iso,provenance:"independent"},{...normal,rpm:2200},{...normal,context:"Boost operating conditions apply"},{...row,key:"engine_max_power_with_epm_kw",context:"EPM"},{...row,key:"engine_max_rated_power_kw",value:"96/91"},{...row,key:"engine_max_power_kw",context:"Boost operating conditions apply"}])assert.equal(documentedMetric([altered],"power"),null);
 assert.equal(documentedMetric([ece,iso],"power"),null);
 assert.equal(documentedMetric([ece,{...ece,value:"166"}],"power"),null);
});
