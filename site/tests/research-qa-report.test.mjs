import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {verifyResearchReport} from "../scripts/verify-research-qa-report.mjs";

function fixture() {
  const langs = ["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
  const projects = ["chromium","firefox","webkit","mobile-chromium"];
  return {errors: [], stats: {expected:40, skipped:0, unexpected:0, flaky:0},
    suites:[{suites:[{specs:langs.map(lang=>({
      title:"live "+lang+" licensed tractor research, technical navigation, advisor and source library",
      tests:projects.map(projectName=>({projectName,status:"expected",expectedStatus:"passed",results:[{status:"passed"}]}))
    }))}]}]};
}
test("requires actual passes for all 10 locales and 4 browsers",()=>{
  assert.deepEqual(verifyResearchReport(fixture()),{required:40,passed:40,executed:40,skipped:0,flaky:0});
});
test("rejects the former all-skipped green report and empty report",()=>{
  const r=fixture(); r.stats={expected:0,skipped:40,unexpected:0,flaky:0};
  assert.throws(()=>verifyResearchReport(r));
  assert.throws(()=>verifyResearchReport({}));
});
test("rejects missing or duplicated journeys even with apparently green totals",()=>{
  const missing=fixture(); missing.suites[0].suites[0].specs.pop(); missing.stats.expected=36;
  assert.throws(()=>verifyResearchReport(missing));
  const duplicate=fixture(); const rows=duplicate.suites[0].suites[0].specs;
  rows[9]=structuredClone(rows[0]);
  assert.throws(()=>verifyResearchReport(duplicate),/duplicate/);
});
test("rejects skipped, failed, expected-failure, flaky, and retried journeys",()=>{
  for(const status of ["skipped","unexpected","flaky"]) {
    const r=fixture(); r.suites[0].suites[0].specs[0].tests[0].status=status;
    assert.throws(()=>verifyResearchReport(r));
  }
  const r=fixture();r.suites[0].suites[0].specs[0].tests[0].expectedStatus="failed";
  assert.throws(()=>verifyResearchReport(r));
  const retry=fixture();retry.suites[0].suites[0].specs[0].tests[0].results.unshift({status:"failed"});
  assert.throws(()=>verifyResearchReport(retry));
});
test("rejects global errors and inconsistent report totals",()=>{
  const r=fixture();r.errors.push({message:"runner error"});
  assert.throws(()=>verifyResearchReport(r));
  const totals=fixture();totals.stats.expected=41;
  assert.throws(()=>verifyResearchReport(totals));
});


test("live research QA uses exact served release and trusted Workers build before any browser journey",()=>{
 const workflow=readFileSync(new URL("../../.github/workflows/tractorvs-nonforum-research-qa.yml",import.meta.url),"utf8");
 const journey=readFileSync(new URL("../e2e-live/tractorvs-research.spec.mjs",import.meta.url),"utf8");
 assert.match(workflow,/TRACTORVS_REQUIRE_WORKERS_BUILD: "true"/);
 assert.match(workflow,/TRACTORVS_REQUIRE_EXACT_TARGET: "true"/);
 assert.ok(workflow.includes('node site/scripts/live-release-readiness.mjs "$GITHUB_SHA" / /tr/ /zh/ /hi/ /pt-br/ /fr/ /de/ /ru/ /ja/ /es/'));
 assert.ok(workflow.indexOf("Await exact trusted production release")<workflow.indexOf("Verify all ten languages using real public research journeys"));
 assert.ok(workflow.includes('RESEARCH_QA_RELEASE_SHA: ${{ steps.release.outputs.release_sha }}'));
 assert.doesNotMatch(workflow,/grep -Fq 'data-research-/);
 assert.match(journey,/process\.env\.RESEARCH_QA_RELEASE_SHA/);
 assert.match(journey,/meta\[name="tractorvs-release-sha"\]/);
 assert.match(journey,/toHaveAttribute\("content",expectedRelease\)/);
 assert.ok((journey.match(/await assertRelease\(\)/g)||[]).length>=10);
});
