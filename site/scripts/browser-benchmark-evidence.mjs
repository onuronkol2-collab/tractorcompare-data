import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {mergeBrowserEvidence} from "./browser-duration-evidence.mjs";
import {verifiedContainerReference} from "./browser-ci-container.mjs";
import {MIRROR_POLICY} from "./browser-ci-ubuntu-mirror.mjs";
import {buildBrowserBenchmarkSample} from "./browser-ci-benchmark-context.mjs";

const projects=new Map([["chromium",1],["firefox",1],["webkit",2],["mobile-chromium",1]]);
const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const metric=n=>Number.isFinite(n)&&n>0;
const imageVersion=s=>typeof s==="string"&&/^\d{8}\.\d+\.\d+$/.test(s);
const percentile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
const distribution=a=>({samples:a.length,medianMs:percentile(a,.5),p95Ms:percentile(a,.95)});
function normalize(sample,expectedWorkers,expectedHead,expectedMode,expectedImage=null){
 if(!sample||sample.headSha!==expectedHead||sample.event!=="workflow_dispatch"||
    sample.workflow!==".github/workflows/playwright-accessibility.yml"||
    sample.workers!==expectedWorkers||sample.dependencyMode!==expectedMode||!positive(sample.runId)||!positive(sample.attempt)||
    sample.runner!=="ubuntu-24.04"||sample.conclusion!=="success"||
    !metric(sample.wallMs)||!Array.isArray(sample.parts)||sample.parts.length!==5)throw Error("Invalid or unsuccessful benchmark sample");
 const containerMode=expectedMode==="official-container"||expectedMode==="webkit-container";
 if(containerMode?sample.containerImage!==expectedImage:sample.containerImage!=null)throw Error("Mixed or unverified benchmark image");
 const byProject=new Map(),inventory=new Map();
 for(const row of sample.parts){
  const part=row?.evidence;
  if(!part||!projects.has(part.project)||part.total!==projects.get(part.project)||
    part.runId!==sample.runId||part.attempt!==sample.attempt||part.headSha!==sample.headSha||
    !metric(row.jobMs)||row.jobMs>sample.wallMs||!metric(row.installMs)||row.installMs>row.jobMs||
    !metric(row.testMs)||row.testMs>row.jobMs||row.installMs+row.testMs>row.jobMs||
    !imageVersion(row.imageVersion)||!metric(row.effectiveCpu)||row.effectiveCpu<expectedWorkers||
    !metric(row.memoryGiB)||row.memoryGiB<expectedWorkers*2||
    !["warm","cold"].includes(row.cache))throw Error("Invalid benchmark job evidence");
  // Every actual shard must report which environment was used. In the
  // targeted experiment all three non-WebKit shards are still native.
  if(containerMode){
   const expectedContainer=expectedMode==="official-container"||part.project==="webkit";
   if(row.executionMode!==(expectedContainer?"container":"native")||(expectedContainer?row.containerImage!==expectedImage:row.containerImage!=null))throw Error("Wrong or missing per-shard execution environment");
  }else if(row.executionMode!=null&&row.executionMode!=="native"||row.containerImage!=null)throw Error("Unexpected container evidence in native run");
  if(expectedMode==="ubuntu-mirror"){
   if(row.mirrorPolicy!==MIRROR_POLICY)throw Error("Wrong or missing per-shard mirror policy");
   if(sample.independentInventoryMatched===true&&(!["http://azure.archive.ubuntu.com/ubuntu/","http://us-east-2.ec2.archive.ubuntu.com/ubuntu/"].includes(row.mirrorPrimary)||!/^[a-f0-9]{64}$/.test(row.mirrorLayoutSha256)||!/^[a-f0-9]{64}$/.test(row.mirrorSourceSha256)))throw Error("Missing actual signed mirror installation receipt evidence");
  }else if(row.mirrorPolicy!=null||row.mirrorPrimary!=null||row.mirrorLayoutSha256!=null||row.mirrorSourceSha256!=null)throw Error("Unexpected per-shard mirror policy");
  const group=byProject.get(part.project)||[];group.push(part);byProject.set(part.project,group);
 }
 for(const [project,total] of projects){
  const parts=byProject.get(project);
  if(parts?.length!==total)throw Error("Incomplete benchmark project");
  const merged=mergeBrowserEvidence(parts);
  if(!merged.files.length||parts.some(part=>!part.cases.some(c=>c.status==="passed")))throw Error("Empty executed benchmark shard");
  for(const part of parts)for(const c of part.cases){
   const key=project+"|"+c.id;
   if(inventory.has(key))throw Error("Duplicate benchmark case");
   inventory.set(key,JSON.stringify([c.file,c.status]));
  }
 }
 if(!inventory.size||inventory.size>100000)throw Error("Invalid benchmark inventory");
 const cachePattern=sample.parts.map(row=>[row.evidence.project,row.evidence.index,row.cache].join(":")).sort().join("|");
 const imagePattern=sample.parts.map(row=>[row.evidence.project,row.evidence.index,row.imageVersion,row.effectiveCpu,Math.floor(row.memoryGiB)].join(":")).sort().join("|");
 const jobs=Object.fromEntries(sample.parts.map(p=>[p.evidence.project+"/"+p.evidence.index,{job:p.jobMs,test:p.testMs,install:p.installMs}]));
 return {inventory,cachePattern,imagePattern,jobs,wall:sample.wallMs,runner:sample.parts.reduce((sum,p)=>sum+p.jobMs,0),install:Math.max(...sample.parts.map(p=>p.installMs))};
}
export function compareBrowserBenchmark({headSha,workers,dimension="workers",baseline,candidate,playwrightVersion}={}){
 const workerExperiment=dimension==="workers"&&[3,4].includes(workers);
 const dependencyExperiment=dimension==="dependencies"&&workers===2;
 const mirrorExperiment=dimension==="ubuntu-mirror"&&workers===2;
 const containerExperiment=["container","webkit-container"].includes(dimension)&&workers===2;
 const image=containerExperiment?verifiedContainerReference(Array(3).fill(playwrightVersion)):null;
 if(!sha(headSha)||(!workerExperiment&&!dependencyExperiment&&!containerExperiment&&!mirrorExperiment)||!Array.isArray(baseline)||!Array.isArray(candidate)||
   baseline.length<3||candidate.length<3||baseline.length>20||candidate.length>20)throw Error("At least three comparable runs per variant are required");
 const ids=new Set();
 const toolchains=[...baseline,...candidate].map(r=>r?.toolchainFingerprint);
 if(toolchains.some(v=>v!=null)&&(!toolchains.every(v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v))||new Set(toolchains).size!==1))throw Error("Mixed or incomplete actual toolchain fingerprints");
 for(const r of [...baseline,...candidate]){
  if(!r||ids.has(r.runId))throw Error("Duplicate benchmark run");
  ids.add(r.runId);
 }
 const a=baseline.map(r=>normalize(r,2,headSha,"baseline")),b=candidate.map(r=>normalize(r,workers,headSha,containerExperiment?(dimension==="webkit-container"?"webkit-container":"official-container"):dependencyExperiment?"verified-preflight":mirrorExperiment?"ubuntu-mirror":"baseline",image));
 const reference=a[0];
 for(const row of [...a,...b]){
  if(row.cachePattern!==reference.cachePattern)throw Error("Mixed cache conditions");
  if(row.imagePattern!==reference.imagePattern)throw Error("Mixed runner image or resource conditions");
  if(row.inventory.size!==reference.inventory.size||[...reference.inventory].some(([key,value])=>row.inventory.get(key)!==value))throw Error("Changed test inventory or pass/skip coverage");
 }
 const summarize=rows=>({wall:distribution(rows.map(x=>x.wall)),runner:distribution(rows.map(x=>x.runner)),maxInstall:distribution(rows.map(x=>x.install)),jobs:Object.fromEntries(Object.keys(reference.jobs).map(key=>[key,Object.fromEntries(["job","test","install"].map(metric=>[metric,distribution(rows.map(row=>row.jobs[key][metric]))]))]))});
 const before=summarize(a),after=summarize(b);
 const allSamples=[...baseline,...candidate];
 const independentInventoryMatched=allSamples.every(r=>r.independentInventoryMatched===true&&r.exactInventoryCount===reference.inventory.size);
 if(allSamples.some(r=>r.independentInventoryMatched===true)&&!independentInventoryMatched)throw Error("Mixed or incomplete independent inventory evidence");
 const savings=(old,next)=>Math.round(10000*(1-next/old))/100;
 const medianSavingsMs=before.wall.medianMs-after.wall.medianMs;
 const materialMedianGain=medianSavingsMs>=Math.max(10000,before.wall.medianMs*0.10);
 const allProjectP95NotWorse=Object.keys(before.jobs).every(key=>after.jobs[key].test.p95Ms<=before.jobs[key].test.p95Ms);
 // A recommendation for review, never a promotion, required-check or release decision.
 const readyForIndependentReview=independentInventoryMatched&&toolchains.every(v=>v!=null)&&materialMedianGain&&after.wall.p95Ms<before.wall.p95Ms&&after.runner.medianMs<=before.runner.medianMs&&allProjectP95NotWorse;
 return {headSha,workers,dimension,...(image?{containerImage:image}:{}),exactCaseCount:reference.inventory.size,baseline:before,candidate:after,
   lowerMedian:after.wall.medianMs<before.wall.medianMs,lowerP95:after.wall.p95Ms<before.wall.p95Ms,
   runnerCostNotIncreased:after.runner.medianMs<=before.runner.medianMs,
   // A pilot must improve both typical and tail latency without increasing
   // runner consumption. Project-level regressions remain visible.
   allProjectP95NotWorse,independentInventoryMatched,materialMedianGain,readyForIndependentReview,
   medianWallReductionPct:savings(before.wall.medianMs,after.wall.medianMs),observedP95WallReductionPct:savings(before.wall.p95Ms,after.wall.p95Ms),medianRunnerReductionPct:savings(before.runner.medianMs,after.runner.medianMs),
   smallSampleCaution:"Nearest-rank p95 is the maximum when sample count is below 20; this is observed tail latency, not a reliable population percentile.",
   actualToolchainMatched:toolchains.every(v=>v!=null),advisoryOnly:true,note:"Caller must verify genuine successful Actions run metadata, runner image, actual timestamps and artifact provenance. No release or worker promotion is authorized."};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv[2])throw Error("Usage: node site/scripts/browser-benchmark-evidence.mjs benchmark.json");
 const raw=JSON.parse(readFileSync(process.argv[2],"utf8"));
 const input=raw.actualRuns?{...raw,baseline:raw.actualRuns.baseline.map(buildBrowserBenchmarkSample),candidate:raw.actualRuns.candidate.map(buildBrowserBenchmarkSample)}:raw;
 console.log(JSON.stringify(compareBrowserBenchmark(input),null,2));
}
