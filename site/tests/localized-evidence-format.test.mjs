import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatRecordedDate} from '../src/lib/localized-evidence-format.mjs';
import {LOCALE_TAGS} from '../src/lib/locales.ts';
for(const [lang,tag] of Object.entries(LOCALE_TAGS)){
 test(lang+' source date preserves the recorded day',()=>{
  const expected=new Intl.DateTimeFormat(tag,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC',calendar:'gregory'}).format(new Date('2026-11-16T00:00:00Z'));
  assert.equal(formatRecordedDate('2026-11-16',tag),expected);
 });
}
test('reject malformed date or impossible calendar date',()=>{
 for(const raw of [null,'','2026-02-30','2026-13-01','2026-11-16T12:00:00Z','11/16/2026'])assert.equal(formatRecordedDate(raw,'en'),null);
 assert.notEqual(formatRecordedDate('2024-02-29','en'),null);
});
test('date rendering retains original machine-readable source date and source registry',()=>{
 const source=readFileSync(new URL('../src/components/ModelSourceIndex.astro',import.meta.url),'utf8');
 const price=readFileSync(new URL('../src/components/TractorMarketPrice.astro',import.meta.url),'utf8');
 assert.match(source,/<time datetime=\{source\.latestRecordVerification\}>/);
 assert.match(source,/formatRecordedDate\(source\.latestRecordVerification,LOCALE_TAGS\[lang\]\)/);
 assert.match(source,/number\.format\(source\.specificationCount\)/);
 assert.match(price,/formatRecordedDate\(price\.observedOn,LOCALE_TAGS\[lang\]\)/);
 assert.match(price,/formatRecordedDate\(p\.observedOn,LOCALE_TAGS\[tractor\.lang\]\)/);
 assert.match(price,/matchingPrice\(tractor,country\)/);
});
