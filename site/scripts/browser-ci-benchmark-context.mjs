// Record a minimal, non-secret environment receipt after successful setup.
// Only manual benchmark jobs use it. A receipt is not independent attestation.
import {readFileSync,writeFileSync,realpathSync} from "node:fs";
import {availableParallelism,totalmem} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {effectiveResources,validateBrowserWorkers,validateBenchmarkSelection} from "./browser-ci-workers.mjs";
import {verifiedContainerReference,validatePulledImage} from "./browser-ci-container.mjs";
import {verifyMirrorInstallReceipt,MIRROR_POLICY} from "./browser-ci-ubuntu-mirror.mjs";
import {profileBrowserJobs} from "./browser-ci-job-profile.mjs";
import {compareBrowserInventory} from "./browser-duration-evidence.mjs";

const matrix=new Map([["chromium",["chromium","1/1","chromium"]],["firefox",["firefox","1/1","firefox"]],["webkit/1",["webkit","1/2","webkit-shard-1"]],["webkit/2",["webkit","2/2","webkit-shard-2"]],["mobile-chromium",["chromium","1/1","mobile-chromium"]]]);
const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const pos=n=>Number.isSafeInteger(n)&&n>0;
const version=v=>typeof v==="string"&&/^\d+\.\d+\.\d+$/.test(v);
const digest=s=>createHash("sha256").update(s).digest("hex");
function shardInfo(project,shard){
 const key=project==="webkit"?"webkit/"+shard?.split("/")[0]:project;
 const row=matrix.get(key);
 if(!row||row[1]!==shard)throw Error("Unknown browser shard");
 return {engine:row[0],jobName:"browser-projects ("+[project,row[0],row[1],row[2]].join(", ")+")"};
}
export function makeBrowserContext({env,checkoutSha,cpu,memory,cpuMax,memoryMax,nodeVersion,npmVersion,packageVersions,lockfileHash,osRelease,inspectImage,mirrorText,mirrorSources,mirrorInstallReceipt}={}){
 if(!env||env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_ACTIONS!=="true"||env.RUNNER_OS!=="Linux"||env.RUNNER_ARCH!=="X64"||
   !/^ID=(?:"ubuntu"|ubuntu)$/m.test(osRelease)||!/^VERSION_ID=(?:"24\.04"|24\.04)$/m.test(osRelease)||
   !sha(env.GITHUB_SHA)||checkoutSha!==env.GITHUB_SHA||!pos(Number(env.GITHUB_RUN_ID))||!pos(Number(env.GITHUB_RUN_ATTEMPT))||
   !/^\d{8}\.\d+\.\d+$/.test(env.ImageVersion||"")||!["true","false"].includes(env.CACHE_HIT)||
   !version(nodeVersion)||!version(npmVersion)||!hash(lockfileHash)||
   !Array.isArray(packageVersions)||packageVersions.length!==4||packageVersions.some(v=>!version(v))||packageVersions.slice(0,3).some(v=>v!==packageVersions[0]))throw Error("Missing or inconsistent actual benchmark environment");
 const {BROWSER_PROJECT:project,BROWSER_SHARD:shard,BROWSER_ENGINE:engine,BROWSER_WORKERS:raw,BROWSER_DEPENDENCY_MODE:mode}=env;
 const info=shardInfo(project,shard);
 if(info.engine!==engine)throw Error("Project engine mismatch");
 validateBenchmarkSelection(raw,mode,env.GITHUB_EVENT_NAME);
 const resources=effectiveResources({cpu,memory,cpuMax,memoryMax}),workers=validateBrowserWorkers(raw,resources);
 if(resources.cpu<workers||resources.memory<workers*2*1024**3)throw Error("Insufficient measured resources");
 const container=mode==="official-container"||mode==="webkit-container"&&project==="webkit";
 let containerImage,mirrorEvidence={};
 if(container){
  containerImage=verifiedContainerReference(packageVersions.slice(0,3));
  if(typeof inspectImage!=="function")throw Error("Missing local image inspection");
  validatePulledImage(containerImage,inspectImage(containerImage));
 }
 if(mode==="ubuntu-mirror"){
  // The installer itself emits a receipt only after the full native
  // installation and exact restoration both succeed. Do not infer route
  // success from the restored configuration alone.
  mirrorEvidence=verifyMirrorInstallReceipt(mirrorInstallReceipt,{runId:Number(env.GITHUB_RUN_ID),attempt:Number(env.GITHUB_RUN_ATTEMPT),headSha:checkoutSha,engine,mirrorText,sources:mirrorSources});
 }
 return {schema:1,runId:Number(env.GITHUB_RUN_ID),attempt:Number(env.GITHUB_RUN_ATTEMPT),headSha:checkoutSha,project,shard,engine,workers,dependencyMode:mode,runner:"ubuntu-24.04",imageVersion:env.ImageVersion,effectiveCpu:resources.cpu,memoryGiB:resources.memory/(1024**3),cache:env.CACHE_HIT==="true"?"warm":"cold",executionMode:container?"container":"native",...(containerImage?{containerImage}:{}),...mirrorEvidence,nodeVersion,npmVersion,packageVersions,lockfileHash,toolchainFingerprint:digest(JSON.stringify([nodeVersion,npmVersion,packageVersions,lockfileHash]))};
}
// Construct the analyzer's sample from downloaded actual job metadata and
// same-run artifacts, not manually typed job durations or CPU numbers.
export function buildBrowserBenchmarkSample({run,jobs,artifacts,inventories}={}){
 const profile=profileBrowserJobs({run,jobs});
 if(run.event!=="workflow_dispatch"||!Array.isArray(artifacts)||artifacts.length!==5||!Array.isArray(inventories)||inventories.length!==4)throw Error("Expected complete manual benchmark artifacts and unsharded inventories");
 const seen=new Set(),parts=[];
 let first,containerImage;
 for(const artifact of artifacts){
  const {context:c,evidence:e,mirrorReceipt:m}=artifact??{};
  if(!c||c.schema!==1||!e||c.runId!==run.id||c.attempt!==run.run_attempt||c.headSha!==run.head_sha||
     e.runId!==c.runId||e.attempt!==c.attempt||e.headSha!==c.headSha||e.project!==c.project||c.shard!==e.index+"/"+e.total||
     !hash(c.toolchainFingerprint)||!hash(c.lockfileHash)||!version(c.nodeVersion)||!version(c.npmVersion)||
     !Array.isArray(c.packageVersions)||c.packageVersions.length!==4||c.packageVersions.some(v=>!version(v))||c.packageVersions.slice(0,3).some(v=>v!==c.packageVersions[0])||
     c.toolchainFingerprint!==digest(JSON.stringify([c.nodeVersion,c.npmVersion,c.packageVersions,c.lockfileHash])))throw Error("Missing or mismatched benchmark artifact identity");
  validateBenchmarkSelection(String(c.workers),c.dependencyMode,run.event);
  const info=shardInfo(c.project,c.shard);
  if(c.engine!==info.engine||c.runner!=="ubuntu-24.04"||seen.has(info.jobName))throw Error("Duplicate or wrong benchmark shard");
  const job=profile.shards.find(j=>j.name===info.jobName);
  if(!job)throw Error("Missing actual job for benchmark shard");
  if(c.dependencyMode==="ubuntu-mirror"){
   if(!m||m.schema!==1||m.policy!==MIRROR_POLICY||c.mirrorPolicy!==m.policy||m.runId!==c.runId||m.attempt!==c.attempt||m.headSha!==c.headSha||m.engine!==c.engine||m.restored!==true||!Number.isFinite(m.elapsedMs)||m.elapsedMs<=0||m.elapsedMs>job.installMs+1000||m.primary!==c.mirrorPrimary||!hash(m.originalMirrorSha256)||m.originalMirrorSha256!==c.mirrorLayoutSha256||m.restoredMirrorSha256!==m.originalMirrorSha256||!hash(m.originalSourceSha256)||m.originalSourceSha256!==c.mirrorSourceSha256||m.restoredSourceSha256!==m.originalSourceSha256)throw Error("Missing or mismatched original installer receipt artifact");
  }else if(m!=null||c.mirrorPolicy!=null||c.mirrorPrimary!=null||c.mirrorLayoutSha256!=null||c.mirrorSourceSha256!=null)throw Error("Unexpected mirror installer receipt in another experiment");
  seen.add(info.jobName);
  if(first&&(first.workers!==c.workers||first.dependencyMode!==c.dependencyMode||first.toolchainFingerprint!==c.toolchainFingerprint))throw Error("Mixed tools or benchmark inputs within a run");
  first??=c;
  if(c.containerImage){if(containerImage&&containerImage!==c.containerImage)throw Error("Mixed container images");containerImage=c.containerImage;}
  parts.push({evidence:e,jobMs:job.jobMs,installMs:job.installMs,testMs:job.testMs,imageVersion:c.imageVersion,effectiveCpu:c.effectiveCpu,memoryGiB:c.memoryGiB,cache:c.cache,executionMode:c.executionMode,...(c.containerImage?{containerImage:c.containerImage}:{}),...(c.mirrorPolicy?{mirrorPolicy:c.mirrorPolicy,mirrorPrimary:c.mirrorPrimary,mirrorLayoutSha256:c.mirrorLayoutSha256,mirrorSourceSha256:c.mirrorSourceSha256}:{})});
 }
 if(seen.size!==profile.shards.length)throw Error("Incomplete actual benchmark shard inventory");
 const covered=new Set();let exactInventoryCount=0;
 for(const item of inventories){
  if(!item||item.version!==1||item.runId!==run.id||item.attempt!==run.run_attempt||item.headSha!==run.head_sha||covered.has(item.project))throw Error("Missing or mixed unsharded listing identity");
  const comparison=compareBrowserInventory({inventory:item.cases,parts:parts.filter(p=>p.evidence.project===item.project).map(p=>p.evidence),headSha:run.head_sha,project:item.project});
  if(!comparison.complete)throw Error("Actual execution differs from independent unsharded inventory: "+item.project);
  covered.add(item.project);exactInventoryCount+=comparison.expected;
 }
 if(covered.size!==4)throw Error("Incomplete unsharded project listing");
 return {independentInventoryMatched:true,exactInventoryCount,headSha:run.head_sha,event:run.event,workflow:run.path,workers:first.workers,dependencyMode:first.dependencyMode,runId:run.id,attempt:run.run_attempt,runner:first.runner,conclusion:run.conclusion,wallMs:profile.wallMs,toolchainFingerprint:first.toolchainFingerprint,...(containerImage?{containerImage}:{}),parts};
}
const optional=path=>{try{return readFileSync(path,"utf8")}catch{return null}};
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const env=process.env,root=realpathSync(process.cwd()),output=resolve(process.argv[2]??".");
 if(root!==realpathSync(env.GITHUB_WORKSPACE)||output!==join(realpathSync(env.RUNNER_TEMP),"tractorvs-browser-context.json"))throw Error("Unexpected receipt output or workspace");
 const exec=(command,args)=>execFileSync(command,args,{encoding:"utf8",timeout:15000,maxBuffer:1024*1024}).trim();
 const receipt=makeBrowserContext({env,checkoutSha:exec("git",["rev-parse","HEAD"]),cpu:availableParallelism(),memory:totalmem(),cpuMax:optional("/sys/fs/cgroup/cpu.max"),memoryMax:optional("/sys/fs/cgroup/memory.max"),nodeVersion:process.versions.node,npmVersion:exec("npm",["--version"]),packageVersions:["@playwright/test","playwright","playwright-core","@axe-core/playwright"].map(name=>JSON.parse(readFileSync(join(root,"node_modules",name,"package.json"),"utf8")).version),lockfileHash:digest(readFileSync(join(root,"package-lock.json"))),osRelease:readFileSync("/etc/os-release","utf8"),inspectImage:image=>{const records=JSON.parse(exec("docker",["image","inspect",image]));if(!Array.isArray(records)||records.length!==1)throw Error("Ambiguous image inspection");return records[0];},mirrorText:optional("/etc/apt/apt-mirrors.txt"),mirrorSources:optional("/etc/apt/sources.list.d/ubuntu.sources"),mirrorInstallReceipt:env.BROWSER_DEPENDENCY_MODE==="ubuntu-mirror"?JSON.parse(readFileSync(join(realpathSync(env.RUNNER_TEMP),"tractorvs-apt-mirror-receipt.json"),"utf8")):undefined});
 writeFileSync(output,JSON.stringify(receipt,null,2)+"\n",{flag:"wx",mode:0o600});
 console.log("Recorded actual manual benchmark environment for "+receipt.project+" "+receipt.shard);
}
