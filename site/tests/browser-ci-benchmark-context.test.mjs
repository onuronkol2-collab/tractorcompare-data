import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {MIRROR_POLICY} from "../scripts/browser-ci-ubuntu-mirror.mjs";
import {makeBrowserContext,buildBrowserBenchmarkSample} from "../scripts/browser-ci-benchmark-context.mjs";
const head="a".repeat(40),GiB=1024**3;
const base={env:{GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTIONS:"true",RUNNER_OS:"Linux",RUNNER_ARCH:"X64",GITHUB_SHA:head,GITHUB_RUN_ID:"7",GITHUB_RUN_ATTEMPT:"1",ImageVersion:"20261129.29.1",CACHE_HIT:"true",BROWSER_PROJECT:"webkit",BROWSER_ENGINE:"webkit",BROWSER_SHARD:"1/2",BROWSER_WORKERS:"2",BROWSER_DEPENDENCY_MODE:"baseline",GH_TOKEN:"never-record"},checkoutSha:head,cpu:4,memory:15*GiB,cpuMax:"max 100000",memoryMax:"max",nodeVersion:"26.14.0",npmVersion:"12.2.3",packageVersions:["1.65.1","1.65.1","1.65.1","4.14.1"],lockfileHash:"a".repeat(64),osRelease:'ID=ubuntu\nVERSION_ID="24.04"\n'};
test("actual environment receipt records explicit allowlisted metadata, never token or complete env",()=>{
 const r=makeBrowserContext(base);assert.equal(r.runId,7);assert.equal(r.effectiveCpu,4);assert.equal(r.memoryGiB,15);assert.equal(r.cache,"warm");assert.equal(r.executionMode,"native");assert.match(r.toolchainFingerprint,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(r).includes("never-record"));
 for(const patch of [{GITHUB_EVENT_NAME:"pull_request"},{GITHUB_SHA:"b".repeat(40)},{ImageVersion:"unknown"},{CACHE_HIT:""},{BROWSER_ENGINE:"chromium"},{BROWSER_SHARD:"3/3"},{BROWSER_WORKERS:"5"}])assert.throws(()=>makeBrowserContext({...base,env:{...base.env,...patch}}));
 assert.throws(()=>makeBrowserContext({...base,packageVersions:["1.65.1","1.65.2","1.65.1","4.14.1"]}));
});
test("container receipt must prove the actual locally inspected approved image; native receipt cannot guess",()=>{
 const opts={...base,env:{...base.env,BROWSER_DEPENDENCY_MODE:"webkit-container"}};
 assert.throws(()=>makeBrowserContext(opts),/inspection/);
 const image="mcr.microsoft.com/playwright@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579";
 const r=makeBrowserContext({...opts,inspectImage:()=>({Os:"linux",Architecture:"amd64",RepoDigests:[image]})});assert.equal(r.containerImage,image);assert.equal(r.executionMode,"container");
});
const at=s=>new Date(Date.UTC(2026,11,3,0,0,s)).toISOString();
const cases=[["chromium","chromium","1/1","chromium"],["firefox","firefox","1/1","firefox"],["webkit","webkit","1/2","webkit-shard-1"],["webkit","webkit","2/2","webkit-shard-2"],["mobile-chromium","chromium","1/1","mobile-chromium"]];
const step=(name,a,b)=>({name,status:"completed",conclusion:"success",started_at:at(a),completed_at:at(b)});
const shared={run_id:7,run_attempt:1,head_sha:head,status:"completed",conclusion:"success",created_at:at(0)};
function fixture(){
 const jobs=cases.map((row,i)=>({...shared,id:i+1,name:"browser-projects ("+row.join(", ")+")",started_at:at(1),completed_at:at(11),steps:[step("Install production build dependencies from lockfile",1,2),step("Install pinned test-only tools without modifying repository lockfile",2,3),step("Install only the required engine",3,5),step("Build inert local TractorVS pages",5,6),step("Execute complete project smoke and axe accessibility baseline",6,10)]}));
 jobs.push({...shared,id:6,name:"browser-smoke",created_at:at(11),started_at:at(12),completed_at:at(14),steps:[step("Require success of all four projects including both WebKit shards",12,13)]});
 const artifacts=cases.map(([project,engine,shard])=>{const c=makeBrowserContext({...base,env:{...base.env,BROWSER_PROJECT:project,BROWSER_ENGINE:engine,BROWSER_SHARD:shard}});const [index,total]=shard.split("/").map(Number);return {context:c,evidence:{version:1,runId:7,attempt:1,headSha:head,project,index,total,successful:true,cases:[{id:"case"+index,file:"e2e/a.spec.mjs",status:"passed",ms:2000}]}}});
 const inventories=[...new Set(cases.map(row=>row[0]))].map(project=>({version:1,runId:7,attempt:1,headSha:head,project,cases:artifacts.filter(a=>a.evidence.project===project).flatMap(a=>a.evidence.cases.map(({id,file})=>({id,file})))}));
 return {run:{id:7,run_attempt:1,head_sha:head,path:".github/workflows/playwright-accessibility.yml",event:"workflow_dispatch",status:"completed",conclusion:"success",created_at:at(0),updated_at:at(15)},jobs,artifacts,inventories};
}
test("sample uses actual GitHub job phases and same-run receipt/artifact identities",()=>{
 const r=buildBrowserBenchmarkSample(fixture());assert.equal(r.wallMs,15000);assert.equal(r.parts.length,5);assert.equal(r.parts[2].jobMs,10000);assert.equal(r.parts[2].installMs,2000);assert.equal(r.parts[2].testMs,4000);assert.match(r.toolchainFingerprint,/^[a-f0-9]{64}$/);
 for(const edit of [x=>x.artifacts.pop(),x=>x.artifacts[0].evidence.attempt=2,x=>x.artifacts[0].context.headSha="b".repeat(40),x=>x.artifacts[1]=x.artifacts[0],x=>x.artifacts[0].context.toolchainFingerprint="b".repeat(64),x=>x.jobs[0].conclusion="failure"]){const x=fixture();edit(x);assert.throws(()=>buildBrowserBenchmarkSample(x));}
});

test("raw benchmark evidence must match all independently listed cases, not just other executed runs",()=>{
 const good=buildBrowserBenchmarkSample(fixture());assert.equal(good.independentInventoryMatched,true);assert.equal(good.exactInventoryCount,5);
 for(const edit of [x=>x.inventories.pop(),x=>x.inventories[0].headSha="b".repeat(40),x=>x.inventories[0].cases.push({id:"never-executed",file:"e2e/a.spec.mjs"}),x=>x.inventories[0].cases[0].file="e2e/other.spec.mjs",x=>x.inventories[0]=x.inventories[1]]){const x=fixture();edit(x);assert.throws(()=>buildBrowserBenchmarkSample(x));}
});

test("restored mirror layout alone cannot claim a successful actual install",()=>{
 const opts={...base,env:{...base.env,BROWSER_DEPENDENCY_MODE:"ubuntu-mirror"}};
 const primary="http://azure.archive.ubuntu.com/ubuntu/",mirrorText=primary+"\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n";
 const mirrorSources="Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble noble-security\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n";
 const hash=s=>createHash("sha256").update(s).digest("hex");
 const inputs={...opts,mirrorText,mirrorSources};
 assert.throws(()=>makeBrowserContext(inputs),/actual mirror installation receipt/);
 const mirrorInstallReceipt={schema:1,policy:MIRROR_POLICY,runId:7,attempt:1,headSha:head,engine:"webkit",primary,elapsedMs:110000,restored:true,originalMirrorSha256:hash(mirrorText),restoredMirrorSha256:hash(mirrorText),originalSourceSha256:hash(mirrorSources),restoredSourceSha256:hash(mirrorSources)};
 const receipt=makeBrowserContext({...inputs,mirrorInstallReceipt});assert.equal(receipt.mirrorPolicy,MIRROR_POLICY);assert.equal(receipt.mirrorPrimary,primary);assert.equal(receipt.mirrorLayoutSha256,hash(mirrorText));
 assert.throws(()=>makeBrowserContext({...inputs,mirrorInstallReceipt:{...mirrorInstallReceipt,attempt:2}}));
});

test("raw original installer receipt must agree with context and actual successful job duration",()=>{
 const input=fixture(),primary="http://azure.archive.ubuntu.com/ubuntu/",mirrorText=primary+"\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n",mirrorSources="Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble noble-security\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n";
 const hash=s=>createHash("sha256").update(s).digest("hex");
 for(const a of input.artifacts){const c=a.context;const receipt={schema:1,policy:MIRROR_POLICY,runId:7,attempt:1,headSha:head,engine:c.engine,primary,elapsedMs:1500,restored:true,originalMirrorSha256:hash(mirrorText),restoredMirrorSha256:hash(mirrorText),originalSourceSha256:hash(mirrorSources),restoredSourceSha256:hash(mirrorSources)};
 a.context=makeBrowserContext({...base,env:{...base.env,BROWSER_PROJECT:c.project,BROWSER_SHARD:c.shard,BROWSER_ENGINE:c.engine,BROWSER_DEPENDENCY_MODE:"ubuntu-mirror"},mirrorText,mirrorSources,mirrorInstallReceipt:receipt});a.mirrorReceipt=receipt;}
 assert.equal(buildBrowserBenchmarkSample(input).dependencyMode,"ubuntu-mirror");
 for(const edit of [x=>delete x.artifacts[0].mirrorReceipt,x=>x.artifacts[0].mirrorReceipt.attempt=2,x=>x.artifacts[0].mirrorReceipt.elapsedMs=90000,x=>x.artifacts[0].mirrorReceipt.restoredSourceSha256="b".repeat(64)]){const x=structuredClone(input);edit(x);assert.throws(()=>buildBrowserBenchmarkSample(x),/original installer receipt/);}
 const baseline=fixture();baseline.artifacts[0].mirrorReceipt=input.artifacts[0].mirrorReceipt;assert.throws(()=>buildBrowserBenchmarkSample(baseline),/Unexpected mirror/);
});
