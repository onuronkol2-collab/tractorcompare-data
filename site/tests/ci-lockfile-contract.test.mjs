import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runtimePolicy,verifyRuntimeVersion} from '../scripts/node-runtime-policy.mjs';
import {verifyDependencyContract,verifyWorkerRouteContract,verifyRegistryIntegrity,verifyWranglerChain} from '../scripts/ci-lockfile-contract.mjs';
const sample=()=>{
 const sitePkg={name:'tractorvs-site',dependencies:{astro:'7.4.14','@astrojs/sitemap':'3.7.7'},devDependencies:{wrangler:'4.170.0'}};
 const nodes=Object.fromEntries(Object.entries({...sitePkg.dependencies,...sitePkg.devDependencies}).map(([n,v])=>['node_modules/'+n,{version:v,integrity:'sha512-fixture'}]));
 return {sitePkg,repoLock:{packages:{site:structuredClone(sitePkg),...structuredClone(nodes)}},siteLock:{packages:{'':structuredClone(sitePkg),...structuredClone(nodes)}}};
};
test('both locked roots agree with the pinned direct dependencies',()=>assert.doesNotThrow(()=>verifyDependencyContract(sample())));
test('a bumped root Astro resolution cannot pass preflight',()=>{const x=sample();x.repoLock.packages['node_modules/astro'].version='999.0.0';assert.throws(()=>verifyDependencyContract(x),/resolution\/integrity drift: astro/)});
test('a stale site manifest or removed integrity cannot pass',()=>{const x=sample();x.siteLock.packages[''].dependencies.astro='0.0.1';assert.throws(()=>verifyDependencyContract(x),/manifest\/lock mismatch/);const y=sample();delete y.siteLock.packages['node_modules/@astrojs/sitemap'].integrity;assert.throws(()=>verifyDependencyContract(y),/resolution\/integrity drift/)});
test('a new dependency cannot silently bypass either lockfile',()=>{const x=sample();x.sitePkg.dependencies.extra='1.0.0';assert.throws(()=>verifyDependencyContract(x),/inventory drift/)});
test('nested direct resolution is rejected rather than hidden by the root lock',()=>{const x=sample();x.repoLock.packages['site/node_modules/astro']={version:'7.4.14'};assert.throws(()=>verifyDependencyContract(x),/nested workspace resolution/)});
const routes=()=>({assets:{run_worker_first:['/language/*','/api/visitor-country','/sitemap.xml','/images/tractors/*']}});
test('both Worker configs require sitemap routing and identical ordered rules',()=>{const x=routes(),y=routes();assert.doesNotThrow(()=>verifyWorkerRouteContract(x,y));y.assets.run_worker_first.splice(2,1);assert.throws(()=>verifyWorkerRouteContract(x,y),/misses \/sitemap.xml/);const z=routes();z.assets.run_worker_first.reverse();assert.throws(()=>verifyWorkerRouteContract(x,z),/parity drift/)});
test('duplicate and catch-all Worker rules cannot pass',()=>{const x=routes(),y=routes();y.assets.run_worker_first.push('/');assert.throws(()=>verifyWorkerRouteContract(x,y),/canonical root/);y.assets.run_worker_first.pop();y.assets.run_worker_first.push('/sitemap.xml');assert.throws(()=>verifyWorkerRouteContract(x,y),/duplicate/)});
test('all three existing CI paths fail early before dependencies or browser installation',()=>{for(const f of ['site-build.yml','playwright-accessibility.yml','tractorvs-production-release-check.yml']){const s=readFileSync(new URL('../../.github/workflows/'+f,import.meta.url),'utf8');const guard=s.indexOf('run: node site/scripts/verify-cloudflare-build-contract.mjs');assert.ok(guard>=0,f);assert.ok(guard<s.indexOf('run: npm ci'),f);assert.ok(s.includes('"package-lock.json"'),f);assert.ok(s.includes('"site/package-lock.json"'),f)}});

test("release readiness uses a YAML block scalar for the Workers Builds check",()=>{const s=readFileSync(new URL("../../.github/workflows/tractorvs-release-readiness.yml",import.meta.url),"utf8");assert.match(s,/^    if: >-\n      github\.repository/m);assert.ok(s.includes("github.event.check_run.name == 'Workers Builds: tractorvs-site'"));assert.ok(s.includes("github.event.check_run.head_sha == github.sha"));});

test('Node version selectors and both Cloudflare runtime dates stay synchronized',()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 const version=read('.node-version').trim();
 assert.equal(version,runtimePolicy.cloudflare);
 for(const p of ['site/.node-version','site/.nvmrc']) assert.equal(read(p).trim(),version,p);
 const root=JSON.parse(read('wrangler.jsonc')),site=JSON.parse(read('site/wrangler.jsonc'));
 assert.equal(root.compatibility_date,'2026-11-29');
 assert.equal(site.compatibility_date,root.compatibility_date);
});

test('all registry lock records have canonical SHA-512 values and consistent Wrangler platform versions',()=>{
 for(const name of ['package-lock.json','site/package-lock.json']){
  const lock=JSON.parse(readFileSync(new URL('../../'+name,import.meta.url),'utf8'));
  assert.doesNotThrow(()=>verifyRegistryIntegrity(lock,name));
  assert.doesNotThrow(()=>verifyWranglerChain(lock,name));
  const k='node_modules/@cloudflare/workerd-linux-arm64';
  const bad=structuredClone(lock);bad.packages[k].integrity=bad.packages[k].integrity.slice(0,-3)+'==';
  assert.throws(()=>verifyRegistryIntegrity(bad,name),/invalid SHA-512/);
  const mismatch=structuredClone(lock);mismatch.packages[k].version='0.0.0';
  assert.throws(()=>verifyWranglerChain(mismatch,name),/platform binary drift/);
  const wrongOrigin=structuredClone(lock);wrongOrigin.packages[k].resolved='https://example.invalid/payload.tgz';
  assert.throws(()=>verifyRegistryIntegrity(wrongOrigin,name),/unreviewed registry origin/);
 }
});

test("temporary Cloudflare build pin is explicit; latest CI is retained and arbitrary fallback rejected",()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 assert.equal(runtimePolicy.ci,"26.14.0");assert.equal(runtimePolicy.cloudflare,"26.13.1");
 for(const p of ["package.json","site/package.json"])assert.equal(JSON.parse(read(p)).engines.node,">="+runtimePolicy.cloudflare);
 for(const [p,k] of [["package-lock.json",""],["package-lock.json","site"],["site/package-lock.json",""]])assert.equal(JSON.parse(read(p)).packages[k].engines.node,">="+runtimePolicy.cloudflare);
 assert.doesNotThrow(()=>verifyRuntimeVersion(runtimePolicy.ci,runtimePolicy.ci));
 assert.doesNotThrow(()=>verifyRuntimeVersion(runtimePolicy.cloudflare,runtimePolicy.cloudflare));
 assert.throws(()=>verifyRuntimeVersion(runtimePolicy.cloudflare,runtimePolicy.ci),/Unapproved/);
 assert.throws(()=>verifyRuntimeVersion("24.22.1","24.22.1"),/Unapproved/);
});
