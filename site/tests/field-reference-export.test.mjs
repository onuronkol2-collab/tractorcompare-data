import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REFERENCE_INPUT,fieldCapacityReference} from '../src/lib/field-capacity-reference.mjs';
import {FIELD_REFERENCE_CSV_PATH,FIELD_REFERENCE_SOURCE,fieldReferenceCsv} from '../src/lib/field-reference-export.mjs';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('fixed example assumptions agree with existing worked example',()=>{
 assert.ok(Object.isFrozen(REFERENCE_INPUT));
 assert.deepEqual([REFERENCE_INPUT.area,REFERENCE_INPUT.width,REFERENCE_INPUT.speed,REFERENCE_INPUT.fuel],[10,3,6,8]);
});
test('all scenarios use the calculator arithmetic and correct units',()=>{
 const rows=fieldCapacityReference();
 assert.deepEqual(rows.map(r=>r.efficiency),[60,75,90]);
 for(const row of rows){approx(row.capacity,3*6*row.efficiency/1000);approx(row.time,10/row.capacity);approx(row.litres,row.time*8);}
 assert.equal(rows[1].capacity,1.35);
});
test('higher field efficiency reduces estimated time and fuel',()=>{
 const rows=fieldCapacityReference();
 assert.ok(rows[0].time>rows[1].time&&rows[1].time>rows[2].time);
 assert.ok(rows[0].litres>rows[1].litres&&rows[1].litres>rows[2].litres);
});
test('rows are fresh and independent of visitor inputs',()=>{
 const rows=fieldCapacityReference();rows[0].capacity=999;
 approx(fieldCapacityReference()[0].capacity,1.08);
 assert.deepEqual(fieldCapacityReference({area:999}),fieldCapacityReference());
});
test('CSV includes exact inputs, units, example status, rounded results and source',()=>{
 const lines=fieldReferenceCsv().trimEnd().split('\r\n');
 assert.equal(lines.length,4);
 assert.equal(lines[0],'area_ha,working_width_m,speed_km_h,assumed_fuel_l_h,field_efficiency_percent,capacity_ha_h,estimated_time_h,estimated_fuel_l,data_kind,reference_url');
 for(const [i,row] of fieldCapacityReference().entries()){
  const columns=lines[i+1].split(',');
  assert.deepEqual(columns.slice(0,4).map(Number),[10,3,6,8]);
  assert.deepEqual(columns.slice(4,8),[String(row.efficiency),row.capacity.toFixed(2),row.time.toFixed(2),row.litres.toFixed(2)]);
  assert.deepEqual(columns.slice(8),['illustrative_calculation',FIELD_REFERENCE_SOURCE]);
 }
});
test('CSV is deterministic, private-input independent and spreadsheet-compatible',()=>{
 const baseline=fieldReferenceCsv();
 assert.equal(fieldReferenceCsv({area:999,privateMarker:'PRIVATE_USER_VALUE'}),baseline);
 assert.ok(!baseline.includes('PRIVATE_USER_VALUE'));
 assert.ok(baseline.endsWith('\r\n'));
 assert.ok(baseline.split('\r\n').filter(Boolean).every(line=>!line.split(',').some(value=>/^[=+@-]/.test(value))));
});
test('existing noindex policy retained; new endpoint is static and linked to existing localized example',()=>{
 assert.equal(FIELD_REFERENCE_CSV_PATH,'/comparison-data/field-capacity-reference.csv');
 const component=readFileSync(new URL('../src/components/FarmCost.astro',import.meta.url),'utf8');
 const endpoint=readFileSync(new URL('../src/pages/comparison-data/field-capacity-reference.csv.ts',import.meta.url),'utf8');
 const headers=readFileSync(new URL('../public/_headers',import.meta.url),'utf8');
 assert.match(component,/id="field-capacity-reference"/);
 assert.match(component,/href=\{FIELD_REFERENCE_CSV_PATH\} download=/);
 assert.match(component,/\{example\[1\]\}/);
 for(const key of ['efficiency','capacity','time','litres'])assert.ok(component.includes('{c.'+key+'}'));
 assert.match(component,/scope="row"/);assert.match(component,/aria-labelledby="field-reference-heading"/);
 assert.match(endpoint,/prerender=true/);assert.match(endpoint,/text\/csv/);
 assert.match(headers,/\/comparison-data\/\*\s+X-Robots-Tag: noindex/);
});

test("reference citation links to the real localized illustrative table without user inputs",async()=>{
 const {fieldReferenceCitation}=await import("../src/lib/field-reference-citation.ts");
 const {LOCALES}=await import("../src/lib/locales.ts");
 for(const lang of LOCALES){const c=fieldReferenceCitation(lang);assert.equal(c.url,"https://tractorvs.com"+(lang==="en"?"":"/"+lang)+"/guides/farm-cost-calculator/#field-capacity-reference");assert.ok(c.label&&c.note&&c.text.includes(c.url));}
 const view=readFileSync(new URL("../src/components/FarmCost.astro",import.meta.url),"utf8");assert.match(view,/href=\{referenceCitation.url\}/);assert.match(view,/\{referenceCitation.note\}/);
});
