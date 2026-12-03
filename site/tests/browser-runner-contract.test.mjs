import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("browser dependency installation uses a pinned LTS runner and retains all required gates",()=>{
  const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
  const matrix=source.slice(source.indexOf("  browser-projects:"),source.indexOf("  browser-smoke:"));
  assert.match(matrix,/^    runs-on: ubuntu-24\.04$/m);
  assert.doesNotMatch(matrix,/^    runs-on: ubuntu-latest$/m);
  assert.match(matrix,/fail-fast: false/);
  for(const [project,engine] of [["chromium","chromium"],["firefox","firefox"],["webkit","webkit"],["mobile-chromium","chromium"]]){
    assert.ok(matrix.includes("- project: "+project+"\n            engine: "+engine),project);
  }
  assert.match(matrix,/playwright install --with-deps "\$BROWSER_ENGINE"/);
  assert.match(matrix,/playwright test --config site\/playwright\.config\.mjs --project="\$BROWSER_PROJECT"/);
  assert.doesNotMatch(matrix,/continue-on-error:|--allow-unauthenticated|--ignore-missing/);
  assert.match(source,/needs: browser-projects/);
  assert.match(source,/test "\$MATRIX_RESULT" = success/);
});

// Check that all logical projects have exactly one complete shard partition.
test("browser matrix retains a complete partition and unique diagnostic names",()=>{
  const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
  const entries=[...source.matchAll(/- project: ([\w-]+)\n +engine: ([\w-]+)\n +shard: '(\d+)\/(\d+)'\n +evidence: ([\w-]+)/g)];
  const groups=new Map();const artifacts=new Set();
  for(const [,project,engine,index,total,evidence] of entries){
    const group=groups.get(project)||{engine,total:Number(total),indices:[]};
    assert.equal(group.engine,engine);assert.equal(group.total,Number(total));
    group.indices.push(Number(index));groups.set(project,group);
    assert.ok(!artifacts.has(evidence));artifacts.add(evidence);
  }
  assert.deepEqual([...groups.keys()].sort(),["chromium","firefox","mobile-chromium","webkit"]);
  assert.equal(groups.get("webkit").total,2);
  for(const {total,indices} of groups.values())assert.deepEqual(indices.sort((a,b)=>a-b),Array.from({length:total},(_,i)=>i+1));
  assert.ok(source.includes('--shard="$BROWSER_SHARD"'));
  assert.ok(source.includes('tractorvs-browser-smoke-artifacts-${{ matrix.evidence }}'));
  assert.match(source,/test "\$MATRIX_RESULT" = success/);
});

test("cache summary shell commands use YAML block scalars",()=>{
 for(const file of ["playwright-accessibility.yml","tractorvs-production-release-check.yml"]){
  const source=readFileSync(new URL("../../.github/workflows/"+file,import.meta.url),"utf8");
  assert.match(source,/run: \|\n\s+printf 'npm download cache hit: %s\\n'/);
  assert.doesNotMatch(source,/run: printf[^\n]*cache hit:/);
 }
});


test("worker tuning is manual only, retains all test shards and baseline default",()=>{
 const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 assert.ok(source.includes("github.event_name == 'workflow_dispatch' && inputs.benchmark_workers || '2'"));
 assert.ok(source.includes('node site/scripts/browser-ci-workers.mjs "$BROWSER_WORKERS" "$BROWSER_DEPENDENCY_MODE"'));
 assert.ok(source.indexOf("Validate benchmark inputs")<source.indexOf("Install pinned npm"));
 assert.ok(source.includes('--shard="$BROWSER_SHARD" --workers="$BROWSER_WORKERS"'));
 assert.ok(source.includes("options: ['2', '3', '4']"));
});
test("standalone npm download cache is bound to its own lockfile without dropping parity tests",()=>{
 const source=readFileSync(new URL("../../.github/workflows/site-build.yml",import.meta.url),"utf8");
 const parity=source.slice(source.indexOf("  cloudflare-runtime-parity:"));
 assert.match(parity,/cache: npm\n\s+cache-dependency-path: site\/package-lock.json/);
 assert.match(parity,/npm ci --workspaces=false --prefer-offline --no-audit --no-fund/);
 assert.match(parity,/npm run test\n\s+npm run build\n\s+npx --no-install wrangler deploy --dry-run/);
});


test("system dependency fast path is manual-only and default retains full installation",()=>{
 const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 assert.ok(source.includes("github.event_name == 'workflow_dispatch' && inputs.benchmark_dependency_mode || 'baseline'"));
 assert.ok(source.includes('baseline) npx playwright install --with-deps "$BROWSER_ENGINE"'));
 assert.ok(source.includes('verified-preflight) node site/scripts/browser-ci-install.mjs "$BROWSER_ENGINE" "$BROWSER_DEPENDENCY_MODE"'));
 assert.ok(source.includes("options: ['baseline', 'verified-preflight', 'official-container', 'webkit-container', 'ubuntu-mirror']"));
 assert.match(source,/\*\) exit 1/);
});

test("container pilot stays in the manual dependency mode, same full matrix and same aggregate",()=>{
 const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 assert.ok(source.includes("github.event_name == 'workflow_dispatch' && inputs.benchmark_dependency_mode || 'baseline'"));
 assert.match(source,/official-container\) node site\/scripts\/browser-ci-container\.mjs pull/);
 assert.ok(source.includes('node site/scripts/browser-ci-container.mjs test "$BROWSER_PROJECT" "$BROWSER_SHARD" "$BROWSER_WORKERS"'));
 assert.match(source,/persist-credentials: false/);
 assert.match(source,/test "\$MATRIX_RESULT" = success/);
});

test("WebKit-only pilot still executes all non-WebKit projects through native CI",()=>{
 const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 assert.match(source,/webkit-container\)\s+if \[ "\$BROWSER_ENGINE" = webkit \]; then\s+node site\/scripts\/browser-ci-container\.mjs pull\s+else\s+npx playwright install --with-deps "\$BROWSER_ENGINE"/);
 assert.ok(source.includes('[ "$BROWSER_DEPENDENCY_MODE" = webkit-container ] && [ "$BROWSER_PROJECT" = webkit ]'));
});

test("native mirror experiment still invokes the complete signed package and browser installation",()=>{
 const source=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 assert.ok(source.includes('ubuntu-mirror) node site/scripts/browser-ci-ubuntu-mirror.mjs "$BROWSER_ENGINE"'));
 assert.ok(source.includes('baseline) npx playwright install --with-deps "$BROWSER_ENGINE"'));
 assert.ok(source.includes("github.event_name == 'workflow_dispatch' && inputs.benchmark_dependency_mode || 'baseline'"));
 assert.match(source,/test "\$MATRIX_RESULT" = success/);
});
