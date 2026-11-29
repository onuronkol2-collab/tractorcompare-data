import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalogModelSlug} from "../src/lib/catalog-route-slug.mjs";
import {checkAutomatedNominalEvidence,nominalEvidenceFingerprint} from "../../scripts/tractor-automated-nominal-evidence.mjs";

const manifest=JSON.parse(readFileSync(new URL("../docs/evidence-quality/vst-16-models-automated-review-20261129.json",import.meta.url),"utf8"));
const sourceUrls=new Set(manifest.sourceDocuments.map(source=>source.url));
const expectedModels=["929 FENTM EX","929 FENTM VX","932 DI","939 DI","MT 180 FENTM","MT 180 HS FENTM","MT 224 1D FENTM","MT 225 1D FENTM"];
test("shared catalogue route keeps legacy normalized model URLs",()=>{
  const id="12345678-1234-4123-8123-123456789abc";
  assert.equal(catalogModelSlug("Başak","Özel 2075",id),"basak-ozel-2075-12345678");
  assert.equal(catalogModelSlug("İŞ","Çığ",id),"is-cig-12345678");
  assert.equal(catalogModelSlug("!!!","???",id),"tractor-12345678");
});

test("VST nominal evidence manifest covers all 16 exact India-market drivetrain variants",()=>{
  assert.equal(manifest.summary.baseModels,8);
  assert.equal(manifest.summary.variants,16);
  assert.equal(manifest.summary.verifiedNominalClaims,492);
  assert.equal(manifest.summary.omittedClaims,0);
  assert.equal(manifest.summary.modelYearsInferred,0);
  assert.equal(manifest.models.length,16);
  assert.deepEqual([...new Set(manifest.models.map(item=>item.model.model))].sort(),expectedModels.slice().sort());
  assert.equal(new Set(manifest.models.map(item=>item.model.tractorId)).size,16);
  assert.equal(new Set(manifest.models.map(item=>item.model.slug)).size,16);
  for(const item of manifest.models){
    assert.equal(item.model.brand,"VST");
    assert.equal(item.model.market,"India");
    assert.equal(item.model.modelYear,null);
    assert.match(item.model.variant,/^(2WD|4WD)\b/);
    assert.equal(item.model.slug,catalogModelSlug(item.model.brand,item.model.model,item.model.tractorId));
    assert.notEqual(item.model.slug,item.model.pageSlug);
    assert.match(item.model.pageSlug,/^[a-z0-9-]+-[a-f0-9]{32}$/);
    assert.ok(item.model.pageSlug.endsWith(item.model.tractorId.replace(/-/g,"")));
    assert.equal(item.claims.length,item.automatedEvidence.rows.length);
    assert.equal(item.claims.length>=8,true);
    assert.equal(item.held.length,0);
    assert.equal(item.modelGates.requiredReview,"not_applicable");
    for(const gate of ["identity","deduplication","sourceProvenance","contentQuality","rls","localeSeo","coverageAfterOmission"])
      assert.equal(item.modelGates[gate],"pass",item.model.model+" "+gate);
    assert.equal(item.modelGates.releaseTests,"pending");
  }
});

test("all 492 retained claims have exact OEM locators, transcribed values and matching identities",()=>{
  const allRows=manifest.models.flatMap(item=>item.automatedEvidence.rows);
  assert.equal(allRows.length,492);
  assert.equal(new Set(manifest.models.flatMap(item=>item.claims.map(claim=>item.model.tractorId+":"+claim.key))).size,492);
  for(const item of manifest.models){
    const proof={...item.automatedEvidence};
    const fingerprint=nominalEvidenceFingerprint(item.model,proof.rows,proof.omittedKeys);
    assert.match(fingerprint,/^[a-f0-9]{64}$/);
    assert.equal(item.automatedEvidence.reviewedFingerprint,undefined);
    assert.equal(item.automatedEvidence.currentFingerprint,undefined);
    proof.reviewedFingerprint=fingerprint;
    proof.currentFingerprint=fingerprint;
    assert.deepEqual(checkAutomatedNominalEvidence({...item,automatedEvidence:proof},item.claims,item.held),[],item.model.model+" "+item.model.variant);
    for(const row of proof.rows){
      assert.equal(row.claimType,"manufacturer_spec");
      assert.equal(row.sourceType,"official_technical_specification");
      assert.equal(row.sourcePublisher,"VST Tillers Tractors");
      assert.ok(sourceUrls.has(row.sourceUrl));
      assert.ok(row.sourceLocator.includes("; row:"));
      assert.ok(row.sourceExcerpt.length>0);
      assert.ok(row.sourceExcerpt.toLowerCase().includes(row.value.toLowerCase()));
      assert.equal(row.sourceCheckedOn,"2026-11-29");
      assert.deepEqual(row.modelIdentity,{brand:item.model.brand,model:item.model.model,market:item.model.market,variant:item.model.variant,modelYear:null});
    }
  }
});

test("variant-specific option scope and the 932 DI paired-speed interpretation stay explicit",()=>{
  const rows=manifest.models.flatMap(item=>item.automatedEvidence.rows.map(row=>({model:item.model.model,variant:item.model.variant,...row})));
  const tyreOptions=rows.filter(row=>row.model.includes("FENTM")&&["front_tire_options","rear_tire_options"].includes(row.key));
  assert.equal(tyreOptions.length,24);
  assert.ok(tyreOptions.every(row=>row.scopeNote.includes("does not map every listed tyre size")));
  const speed=rows.filter(row=>row.model==="932 DI"&&row.key==="max_forward_speed");
  assert.equal(speed.length,2);
  assert.ok(speed.every(row=>row.scopeNote.includes("2WD-then-4WD order")));
});
