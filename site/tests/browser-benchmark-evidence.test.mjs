import test from "node:test";
import assert from "node:assert/strict";
import {compareBrowserBenchmark} from "../scripts/browser-benchmark-evidence.mjs";
const head="a".repeat(40),matrix=[["chromium",1,1],["firefox",1,1],["webkit",1,2],["webkit",2,2],["mobile-chromium",1,1]];
const sample=(runId,workers,wallMs)=>({headSha:head,event:"workflow_dispatch",workflow:".github/workflows/playwright-accessibility.yml",workers,dependencyMode:"baseline",runId,attempt:1,runner:"ubuntu-24.04",conclusion:"success",wallMs,parts:matrix.map(([project,index,total])=>({jobMs:wallMs-1000,installMs:1000,testMs:wallMs-2500,imageVersion:"20261129.29.1",effectiveCpu:4,memoryGiB:15.6,cache:"warm",evidence:{version:1,runId,attempt:1,headSha:head,project,index,total,successful:true,cases:[{id:"case"+index,file:"e2e/a.spec.mjs",ms:2000,status:"passed"}]}}))});
const manifest=()=>({headSha:head,workers:3,baseline:[sample(1,2,12000),sample(2,2,11000),sample(3,2,13000)],candidate:[sample(4,3,9000),sample(5,3,8000),sample(6,3,10000)]});
test("exact complete equivalent run sets compare actual wall and runner durations separately",()=>{
 const r=compareBrowserBenchmark(manifest());
 assert.equal(r.exactCaseCount,5);assert.equal(r.baseline.wall.medianMs,12000);
 assert.equal(r.candidate.wall.p95Ms,10000);assert.equal(r.lowerMedian,true);
 assert.equal(r.lowerP95,true);assert.equal(r.runnerCostNotIncreased,true);assert.equal(r.advisoryOnly,true);
 assert.equal(r.allProjectP95NotWorse,true);assert.equal(r.candidate.jobs["mobile-chromium/1"].test.medianMs,6500);
});
test("no apparent speed gain may come from missing, changed, flaky, skipped or mixed evidence",()=>{
 for(const change of [
  x=>x.candidate[0].parts.pop(),
  x=>x.candidate[0].parts[0].evidence.cases[0].status="skipped",
  x=>x.candidate[0].parts[0].evidence.cases[0].id="different",
  x=>x.candidate[0].parts[0].evidence.successful=false,
  x=>x.candidate[0].parts[0].evidence.headSha="b".repeat(40),
  x=>x.candidate[0].parts[0].cache="cold",
  x=>x.candidate[0].parts[0].imageVersion="20261122.23.1",
  x=>x.candidate[0].parts[0].effectiveCpu=2,
  x=>x.candidate[0].parts[0].memoryGiB=3,
  x=>x.candidate[0].parts[0].testMs=x.candidate[0].parts[0].jobMs,
  x=>{for(const part of [...x.baseline,...x.candidate].flatMap(row=>row.parts))part.evidence.cases[0].status="skipped"},
  x=>x.candidate[0].conclusion="cancelled",
  x=>x.candidate[0].runId=1,
  x=>x.candidate.pop()
 ]){const m=manifest();change(m);assert.throws(()=>compareBrowserBenchmark(m));}
});


test("worker and system dependency experiments cannot be mixed",()=>{
 const m=manifest();m.candidate[0].dependencyMode="verified-preflight";assert.throws(()=>compareBrowserBenchmark(m),/benchmark sample/);
 const d=manifest();d.dimension="dependencies";d.workers=2;
 for(const row of d.candidate){row.workers=2;row.dependencyMode="verified-preflight";}
 assert.equal(compareBrowserBenchmark(d).dimension,"dependencies");
 d.candidate[0].workers=3;assert.throws(()=>compareBrowserBenchmark(d),/benchmark sample/);
});

test("official-container experiment requires exact verified matching digest and complete native baseline",()=>{
 const m=manifest();m.dimension="container";m.workers=2;m.playwrightVersion="1.65.1";
 const image="mcr.microsoft.com/playwright@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579";
 for(const r of m.candidate){r.workers=2;r.dependencyMode="official-container";r.containerImage=image;for(const p of r.parts){p.executionMode="container";p.containerImage=image;}}
 assert.equal(compareBrowserBenchmark(m).containerImage,image);
 m.candidate[0].containerImage="mcr.microsoft.com/playwright:latest";assert.throws(()=>compareBrowserBenchmark(m));m.candidate[0].containerImage=image;
 m.baseline[0].containerImage=image;assert.throws(()=>compareBrowserBenchmark(m));delete m.baseline[0].containerImage;
 m.playwrightVersion="1.65.2";assert.throws(()=>compareBrowserBenchmark(m));
});

test("targeted WebKit sample requires exactly two verified container shards and three native shards",()=>{
 const m=manifest();m.dimension="webkit-container";m.workers=2;m.playwrightVersion="1.65.1";
 const image=verifiedImageForTest();
 for(const r of m.candidate){r.workers=2;r.dependencyMode="webkit-container";r.containerImage=image;for(const p of r.parts){const isWebKit=p.evidence.project==="webkit";p.executionMode=isWebKit?"container":"native";if(isWebKit)p.containerImage=image;}}
 assert.equal(compareBrowserBenchmark(m).dimension,"webkit-container");
 const webkit=m.candidate[0].parts[2];webkit.executionMode="native";assert.throws(()=>compareBrowserBenchmark(m),/per-shard/);webkit.executionMode="container";
 m.candidate[0].parts[0].containerImage=image;assert.throws(()=>compareBrowserBenchmark(m),/per-shard/);
});
function verifiedImageForTest(){return "mcr.microsoft.com/playwright@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579";}

test("native canonical mirror comparison requires exact complete per-shard policy and separate native baseline",()=>{
 const m=manifest();m.dimension="ubuntu-mirror";m.workers=2;
 for(const r of m.candidate){r.workers=2;r.dependencyMode="ubuntu-mirror";for(const p of r.parts)p.mirrorPolicy="ubuntu-canonical-first-v1";}
 assert.equal(compareBrowserBenchmark(m).dimension,"ubuntu-mirror");
 delete m.candidate[0].parts[0].mirrorPolicy;assert.throws(()=>compareBrowserBenchmark(m),/mirror policy/);m.candidate[0].parts[0].mirrorPolicy="ubuntu-canonical-first-v1";
 m.baseline[0].parts[0].mirrorPolicy="ubuntu-canonical-first-v1";assert.throws(()=>compareBrowserBenchmark(m),/mirror policy/);
});

test("actual toolchain fingerprints must all match across both benchmark arms",()=>{
 const m=manifest();assert.equal(compareBrowserBenchmark(m).actualToolchainMatched,false);
 for(const r of [...m.baseline,...m.candidate])r.toolchainFingerprint="a".repeat(64);
 assert.equal(compareBrowserBenchmark(m).actualToolchainMatched,true);
 m.candidate[0].toolchainFingerprint="b".repeat(64);assert.throws(()=>compareBrowserBenchmark(m),/toolchain/);
 delete m.candidate[0].toolchainFingerprint;assert.throws(()=>compareBrowserBenchmark(m),/toolchain/);
});

test("review recommendation requires material median gain, independent full inventories and actual toolchain match",()=>{
 const m=manifest();assert.equal(compareBrowserBenchmark(m).readyForIndependentReview,false);
 for(const r of [...m.baseline,...m.candidate]){r.toolchainFingerprint="a".repeat(64);r.independentInventoryMatched=true;r.exactInventoryCount=5;r.wallMs*=10;for(const p of r.parts){p.jobMs*=10;p.installMs*=10;p.testMs*=10;}}
 const good=compareBrowserBenchmark(m);assert.equal(good.independentInventoryMatched,true);assert.equal(good.materialMedianGain,true);assert.equal(good.readyForIndependentReview,true);assert.equal(good.medianWallReductionPct,25);
 m.candidate[0].exactInventoryCount=4;assert.throws(()=>compareBrowserBenchmark(m),/independent inventory/);m.candidate[0].exactInventoryCount=5;
 for(const r of m.candidate){r.wallMs+=29000;for(const p of r.parts)p.jobMs+=29000;}
 assert.equal(compareBrowserBenchmark(m).readyForIndependentReview,false);
});

test("actual mirror comparison requires installer receipt fingerprints on every candidate shard",()=>{
 const m=manifest();m.dimension="ubuntu-mirror";m.workers=2;
 for(const r of [...m.baseline,...m.candidate]){r.independentInventoryMatched=true;r.exactInventoryCount=5;r.toolchainFingerprint="a".repeat(64);}
 for(const r of m.candidate){r.workers=2;r.dependencyMode="ubuntu-mirror";for(const p of r.parts)p.mirrorPolicy="ubuntu-canonical-first-v1";}
 assert.throws(()=>compareBrowserBenchmark(m),/actual signed mirror installation receipt/);
 for(const r of m.candidate)for(const p of r.parts)Object.assign(p,{mirrorPrimary:"http://azure.archive.ubuntu.com/ubuntu/",mirrorLayoutSha256:"a".repeat(64),mirrorSourceSha256:"b".repeat(64)});
 assert.equal(compareBrowserBenchmark(m).independentInventoryMatched,true);
 m.candidate[0].parts[0].mirrorPrimary="unknown";assert.throws(()=>compareBrowserBenchmark(m),/actual signed mirror installation receipt/);
});
