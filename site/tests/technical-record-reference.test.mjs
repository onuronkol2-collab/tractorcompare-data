import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {specificationAnchors,technicalRecordReference,linkedSpecificationAnchors} from "../src/lib/technical-record-reference.ts";
import {ANSWER_RECORD_COPY} from "../src/lib/model-evidence-answer-i18n.ts";
import {LOCALES} from "../src/lib/locales.ts";
test("only exact unique safe record IDs receive navigable anchors",()=>{
 const rows=["good-1","duplicate","duplicate","bad#id","bad id","../x",""].map(spec_id=>({spec_id,verified_at:"2026-11-18T20:00:00Z"}));
 const anchors=specificationAnchors(rows);
 assert.deepEqual([...anchors],[["good-1","spec-record-good-1"]]);
 assert.deepEqual(technicalRecordReference(rows[0],anchors),{id:"good-1",anchor:"spec-record-good-1",verifiedDate:"2026-11-18"});
 for(const row of rows.slice(1))assert.equal(technicalRecordReference(row,anchors),null);
 assert.equal(technicalRecordReference({...rows[0],verified_at:"2026-11-18"},anchors),null);
 assert.equal(technicalRecordReference({...rows[0],verified_at:"2099-01-01T00:00:00Z"},anchors),null);
});
test("visible record navigation and UTC date use the same catalogue identity in every language",()=>{
 assert.deepEqual(Object.keys(ANSWER_RECORD_COPY).sort(),[...LOCALES].sort());
 for(const locale of LOCALES)assert.ok(ANSWER_RECORD_COPY[locale].every(s=>s.trim()));
 const page=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 assert.match(page,/id=\{rawRecordAnchors.get\(spec.spec_id\)\}/);
 assert.match(page,/href=\{"#"\+item.record.anchor\}/);
 assert.match(page,/datetime=\{item.record.verifiedDate\}/);
 assert.match(page,/timeZone:"UTC"/);
});

test("record links receive only exact, unique, actually rendered targets",()=>{
 const a={spec_id:"a"},b={spec_id:"b"},c={spec_id:"c"},dup={spec_id:"dup"};
 const ref=id=>({id,anchor:"spec-record-"+id,verifiedDate:"2026-11-18"});
 assert.deepEqual([...linkedSpecificationAnchors([a,b,c,dup,dup],[a,b,dup],[ref("a"),ref("a"),ref("c"),ref("dup"),{...ref("b"),anchor:"spec-record-a"}])],[["a","spec-record-a"]]);
 assert.deepEqual([...linkedSpecificationAnchors([a],[a,a],[ref("a")])],[]);
 assert.deepEqual([...linkedSpecificationAnchors([a],[a],[])],[]);
 const page=readFileSync(new URL("../src/components/TractorDetail.astro",import.meta.url),"utf8");
 assert.ok(page.includes("groups.flatMap(group=>group.specifications),answerItems.map(item=>item.record)"));
});
