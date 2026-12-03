import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifyLiveBrowserReport} from "../scripts/verify-live-browser-report.mjs";
import {meetsTouchTargetHeight,MIN_TOUCH_HEIGHT,GEOMETRY_EPSILON} from "../e2e/support/touch-target-height.mjs";
const project="chromium";
const spec=(title,skip=false)=>({title,tests:[{projectName:project,status:skip?"skipped":"expected",expectedStatus:skip?"skipped":"passed",results:[{status:skip?"skipped":"passed"}]}]});
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
const family=lang=>"live reviewed IMPULS family "+lang+" source table and pair navigation";
const report=(pre=false)=>{
 const titles=[
  "live initial warning survives native selection, common-data filter and swap",
  "live MF 5S.125 and TYM option rows carry separate source-based transmission cautions",
  ...locales.filter(lang=>lang!=="tr").map(lang=>"live "+lang+" comparison preserves localized source cautions across real interactions"),
  ...locales.map(lang=>"live farm tools "+lang+" calculation and local shortlist")
 ];
 const specs=titles.map(title=>spec(title));
 for(const lang of locales)for(const title of [
  "live "+lang+" language switch retains dynamically selected pair",
  "live "+lang+" research sidebar filters published tractors and preserves SEO",
  "live "+lang+" shared technical view remains active after language change",
  family(lang)
 ])specs.push(spec(title,pre));
 specs.push(spec("live mobile comparison announces loading, recovers from a failed request and preserves citations",pre),spec("live different-entry view and empty catalogue reset survive real user interactions",pre));
 return {stats:{expected:pre?21:63,skipped:pre?42:0,unexpected:0,flaky:0,duration:1234},errors:[],suites:[{specs}]};
};
test("complete per-browser production and explicit baseline evidence accepted",()=>{
 assert.equal(verifyLiveBrowserReport(report(),project).passed,63);
 assert.equal(verifyLiveBrowserReport(report(true),project,true).skipped,42);
});
test("production skip, flaky, missing, wrong browser and retried tests fail closed",()=>{
 assert.throws(()=>verifyLiveBrowserReport(report(true),project),/skipped/);
 for(const mutate of [r=>r.stats.flaky=1,r=>r.suites[0].specs.pop(),r=>r.suites[0].specs[0].tests[0].projectName="firefox",r=>r.suites[0].specs[0].tests[0].results.push({status:"passed"}),r=>r.errors.push({message:"error"})]){
  const r=report();mutate(r);assert.throws(()=>verifyLiveBrowserReport(r,project));
 }
 const r=report(true);r.suites[0].specs[21].title="unapproved skip";assert.throws(()=>verifyLiveBrowserReport(r,project,true),/Unexpected skipped/);
});
test("IMPULS family cannot disappear or be replaced with another passing test",()=>{
 for(const pre of [false,true]){
  const r=report(pre),entry=r.suites[0].specs.find(x=>x.title===family("ja"));
  entry.title="unrelated passing test";
  assert.throws(()=>verifyLiveBrowserReport(r,project,pre),/Missing named|Unexpected skipped/);
 }
 const r=report(true),entry=r.suites[0].specs.find(x=>x.title===family("ja"));
 entry.tests[0].results=[];assert.throws(()=>verifyLiveBrowserReport(r,project,true),/Missing explicit skipped evidence/);
 const source=readFileSync(new URL("../e2e/tractorvs-live-compare.spec.mjs",import.meta.url),"utf8");
 assert.match(source,/test\("live reviewed IMPULS family "\+lang\+" source table and pair navigation",async\(\{page\}\)=>\{\s*test.skip\(process.env.COMPARE_QA_PREDEPLOY==="true"/);
});
test("live workflow has bounded parallelism, all four projects, common gate, evidence and stable aggregate",()=>{
 const w=readFileSync(new URL("../../.github/workflows/tractorvs-compare-live-browser-qa.yml",import.meta.url),"utf8");
 assert.match(w,/max-parallel: 2/);
 assert.match(w,/fail-fast: false/);
 for(const p of ["chromium","firefox","webkit","mobile-chromium"])assert.ok(w.includes("- project: "+p));
 assert.match(w,/needs: release-readiness/);
 assert.match(w,/production-browser:\n/);
 assert.match(w,/needs: \[release-readiness, live-browser-projects\]/);
 assert.match(w,/verify-live-browser-report\.mjs/);
 assert.match(w,/TRACTORVS_EXACT_SNAPSHOT: "true"/);
 assert.equal((w.match(/TRACTORVS_EXACT_SNAPSHOT: "true"/g)||[]).length,2);
 assert.match(w,/test "\$MATRIX_RESULT" = success/);
 assert.doesNotMatch(w,/continue-on-error:/);
 assert.match(w,/\n        env:\n          PLAYWRIGHT_JSON_OUTPUT_FILE: \$\{\{ runner\.temp \}\}/);
 assert.doesNotMatch(w,/\n      PLAYWRIGHT_JSON_OUTPUT_FILE:/);
});

test("external production build handoff and fixed owner QA request fail closed",()=>{
 const w=readFileSync(new URL("../../.github/workflows/tractorvs-compare-live-browser-qa.yml",import.meta.url),"utf8");
 assert.match(w,/check_run:\n    types: \[completed\]/);
 assert.match(w,/issue_comment:\n    types: \[created\]/);
 const cf="github.event_name == 'check_run' && github.ref == 'refs/heads/main' && github.event.repository.full_name == 'onuronkol2-collab/tractorcompare-data' && github.event.check_run.app.id == 85455 && github.event.check_run.app.slug == 'cloudflare-workers-and-pages' && github.event.check_run.name == 'Workers Builds: tractorvs-site' && contains(github.event.check_run.details_url, '/workers/services/view/tractorvs-site/production/builds/') && github.event.check_run.conclusion == 'success' && github.event.check_run.head_sha == github.sha";
 const cmd="github.event_name == 'issue_comment' && github.ref == 'refs/heads/main' && github.event.repository.full_name == 'onuronkol2-collab/tractorcompare-data' && github.event.issue.number == 767 && !github.event.issue.pull_request && github.event.comment.author_association == 'OWNER' && github.event.comment.user.id == github.event.repository.owner.id && github.event.comment.user.login == github.repository_owner && github.event.comment.user.type == 'User' && github.actor == github.repository_owner && github.event.comment.body == format('QA LIVE {0}', github.sha)";
 const gate=w.split("  release-readiness:\n")[1].split("    runs-on:")[0];
 const aggregate=w.split("  production-browser:\n")[1].split("    runs-on:")[0];
 for(const source of [gate,aggregate]){
  assert.ok(source.includes(cf));
  assert.ok(source.includes(cmd));
  assert.ok(source.includes("github.ref == 'refs/heads/main'"));
 }
 const concurrency=w.split("\nconcurrency:")[1].split("\njobs:")[0];
 assert.ok(concurrency.includes(cf));
 assert.ok(concurrency.includes(cmd));
 const cancel=concurrency.split("cancel-in-progress:")[1];
 assert.ok(!cancel.includes("check_run"));
 assert.ok(!cancel.includes("issue_comment"));
 assert.equal((w.match(/persist-credentials: false/g)||[]).length,2);
 assert.ok(w.includes('test "$(git rev-parse HEAD)" = "$GITHUB_SHA"'));
 assert.ok(w.includes('node site/scripts/live-release-readiness.mjs "$GITHUB_SHA" /tr/compare/ /tr/tractors/'));
 assert.ok(!w.includes("${{ github.event.comment.body }}"));
 assert.ok(!w.includes("actions: write"));
 assert.ok(!w.includes("contents: write"));
});


test("live farm calculator disclosure clicks target the direct summary, not the nested report preview",()=>{
 const source=readFileSync(new URL("../e2e/tractorvs-live-compare.spec.mjs",import.meta.url),"utf8");
 const component=readFileSync(new URL("../src/components/FarmInvestmentPlanning.astro",import.meta.url),"utf8");
 for(const [variable,id] of [["ownership","farm-ownership-plan"],["field","farm-field-plan"]]){
  assert.ok(source.includes('const '+variable+'=page.locator("#'+id+'");await '+variable+'.locator(":scope > summary").click();'),id);
  assert.ok(!source.includes(variable+'.locator("summary").click()'),id+" ambiguous descendant click");
  const disclosure=component.split('id="'+id+'">')[1];
  assert.ok(disclosure?.trimStart().startsWith("<summary>"),id+" direct summary");
  const form=disclosure.split("</form>")[0];
  assert.match(form,/<details data-project-report-preview hidden><summary>/,id+" nested report preview");
 }
});

test("44px touch target geometry allows only measured numerical noise with an independently confirmed CSS minimum",()=>{
 assert.equal(MIN_TOUCH_HEIGHT,44);
 assert.equal(GEOMETRY_EPSILON,0.00001);
 assert.equal(meetsTouchTargetHeight(44),true);
 assert.equal(meetsTouchTargetHeight(48),true);
 assert.equal(meetsTouchTargetHeight(43.99999237060547,"44px"),true);
 assert.equal(meetsTouchTargetHeight(43.99999237060547,"44.5px"),true);
 for(const h of [43,43.99,43.9999,43.99998,0,-1,NaN,Infinity,-Infinity,undefined,null,"44"]){
  assert.equal(meetsTouchTargetHeight(h,"44px"),false,String(h));
 }
 for(const css of [undefined,null,"auto","43.999999px","43px","44","44em","44px junk","calc(44px)","Infinitypx",44]){
  assert.equal(meetsTouchTargetHeight(43.99999237060547,css),false,String(css));
 }
 const source=readFileSync(new URL("../e2e/tractorvs-live-compare.spec.mjs",import.meta.url),"utf8");
 assert.match(source,/await expect44pxTarget\(local\);/);
 assert.match(source,/await expect44pxTarget\(pair\);/);
 assert.match(source,/await expect\(locator\)\.toBeVisible\(\)/);
 assert.match(source,/getComputedStyle\(element\)\.minHeight/);
 assert.match(source,/expect\(meetsTouchTargetHeight\(height,minHeight\)/);
 const css=readFileSync(new URL("../src/styles/model-research-toc.css",import.meta.url),"utf8");
 const family=readFileSync(new URL("../src/components/ReviewedFamilyComparison.astro",import.meta.url),"utf8");
 assert.match(css,/\.model-answer-links a[\s\S]{0,200}min-height:44px/);
 assert.match(family,/\.family-pair-nav a\{[^}]*min-height:44px/);
});
