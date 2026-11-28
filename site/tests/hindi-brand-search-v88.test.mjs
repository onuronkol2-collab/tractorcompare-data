import test from 'node:test';
import assert from 'node:assert/strict';
import {hindiBrandLabel,hindiBrandQuery} from '../src/lib/hindi-brand-search.mjs';
import {normalizeModelSearch} from '../src/lib/farm-model-search.mjs';
import {compactModelCode,matchesModelCode} from '../src/lib/model-code-search.mjs';
test('three observed native brand spellings retain exact model code',()=>{
 for(const [q,b,expected] of [['स्वराज 724 xm ऑर्चर्ड nt','Swaraj','swaraj 724 xm orchard nt'],['महिंद्रा ओजा 2127','Mahindra','mahindra oja 2127'],['सोनालिका टाइगर di 30','Sonalika','sonalika tiger di 30']])assert.equal(hindiBrandQuery(normalizeModelSearch(q),b),expected);
});
test('no brand borrowing or partial brand matches',()=>{
 for(const [q,b] of [['स्वराज 724','Mahindra'],['स्वराजी 724','Swaraj'],['other स्वराज 724','Swaraj'],['स्वराज 724','Swaraj Export'],['swaraj 724','Swaraj']])assert.equal(hindiBrandQuery(q,b),null);
});
test('unknown context is never silently stripped or inferred',()=>{
 assert.equal(hindiBrandQuery('स्वराज 724 4x4 लाल कीमत','Swaraj'),'swaraj 724 4x4 लाल कीमत');
 assert.equal(hindiBrandQuery('सोनालिका 125 hp tractor price','Sonalika'),'sonalika 125 hp tractor price');
 assert.equal(hindiBrandQuery('महिंद्रा '+ 'x'.repeat(110),'Mahindra'),null);
});
test('V84 compact matching still distinguishes variant suffixes and leading zeroes',()=>{
 const q=hindiBrandQuery('स्वराज 724 xm ऑर्चर्ड nt','Swaraj');
 assert.ok(matchesModelCode(q,'swaraj',compactModelCode('724 xm orchard nt')));
 assert.equal(matchesModelCode(q,'swaraj',compactModelCode('724 xm orchard')),false);
 assert.equal(matchesModelCode('swaraj 724','swaraj',compactModelCode('0724')),false);
});
test('native label only for explicit reviewed candidates',()=>{
 assert.equal(hindiBrandLabel('Sonalika'),'सोनालिका');
 assert.equal(hindiBrandLabel('Swaraj'),'स्वराज');
 assert.equal(hindiBrandLabel('Mahindra'),'महिंद्रा');
 assert.equal(hindiBrandLabel('TAFE'),null);
 assert.equal(hindiBrandLabel('Sonalika International'),null);
});
