// Offline preparation only; deliberately no network calls or deployment command.
import {createHash} from "node:crypto";
import {readFile,writeFile,lstat,mkdir,copyFile,cp} from "node:fs/promises";
import {join,resolve,relative,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {inventory,releasePages} from "./github-build-evidence.mjs";
import {hasReleaseSha} from "../src/lib/release-provenance.mjs";
const repo="onuronkol2-collab/tractorcompare-data";
export const pilotName="tractorvs-github-isolated-pilot";
export const productionAccount="42935faed946fdb2a2171156eaa7c221";
// Evidence-based pilot resource limits, independent of provider authentication.
// 2026-12-02 main shadow 46917685276: 551701711 static bytes; 10997 files.
// Keep the unpacked and compressed archive budgets aligned with the extractor.
export const pilotBudget=Object.freeze({
 staticFiles:20000,staticBytes:640*1024*1024,staticFileBytes:25*1024*1024,
 workerFiles:128,workerBytes:16*1024*1024,workerFileBytes:10*1024*1024,
 manifestBytes:16*1024*1024,archiveBytes:256*1024*1024,extractedBytes:680*1024*1024
});
const validSha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const validDigest=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const require=(ok,msg)=>{if(!ok)throw Error("[isolated pilot] "+msg);};
const digest=b=>createHash("sha256").update(b).digest("hex");
const numeric=s=>typeof s==="string"&&/^[1-9][0-9]*$/.test(s);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fileDigest=async p=>{require((await lstat(p)).isFile(),"not a regular file");const b=await readFile(p);return {sha256:digest(b),bytes:b.length};};
export function verifyPilotIdentity(m,{commit,runId,attempt}){
 require(validSha(commit)&&numeric(runId)&&numeric(attempt),"invalid independent expected identity");
 require(m?.schema===1&&m.repository===repo&&m.commit===commit&&m.ref==="refs/heads/main"&&m.event==="workflow_dispatch"&&m.runId===runId&&m.attempt===attempt,"not exact trusted-main shadow identity");
 require(m.workflowRef===repo+"/.github/workflows/tractorvs-github-pilot-package.yml@refs/heads/main","not pilot packaging workflow");
 require(m.kind==="shadow-no-deploy"&&m.productionEligible===false&&m.releasePages===releasePages.length,"invalid shadow mode");
 require(m.node==="26.14.0"&&m.npm==="12.2.3","runtime drift");
 return true;
}
function validateEntries(entries,maxFiles,maxBytes,maxFile){
 require(Array.isArray(entries)&&entries.length>0&&entries.length<=maxFiles,"file count exceeds pilot budget");
 let total=0,prev="";
 for(const e of entries){
  require(e&&typeof e.path==="string"&&e.path>prev&&e.path.split("/").every(p=>p&&p!=="."&&p!=="..")&&!/[\\\\\u0000-\u001f\u007f]/u.test(e.path)&&!e.path.includes(":"),"unsafe or duplicate path");
  require(validDigest(e.sha256)&&Number.isSafeInteger(e.bytes)&&e.bytes>=0&&e.bytes<=maxFile,"invalid file digest/size");
  total+=e.bytes;prev=e.path;
 }
 require(total<=maxBytes,"pilot byte budget exceeded: observed="+total+" limit="+maxBytes);
 return total;
}
export function verifyPilotInventory(m){
 const staticBytes=validateEntries(m.staticFiles,pilotBudget.staticFiles,pilotBudget.staticBytes,pilotBudget.staticFileBytes);
 const bundleBytes=validateEntries(m.workerFiles,pilotBudget.workerFiles,pilotBudget.workerBytes,pilotBudget.workerFileBytes);
 return {staticBytes,bundleBytes};
}
export function verifyPilotBundleLayout(entries){
 require(entries.some(x=>x.path==="index.js"),"review actual bundle entrypoint before pilot");
 // Wrangler dry-run creates README.md alongside index.js and its source map.
 // Retain the README in the authenticated inventory, but never stage it.
 require(entries.every(x=>["index.js","index.js.map"].includes(x.path)||(x.path==="README.md"&&x.bytes<=4096)),"unreviewed bundle modules");
}
export async function verifyPilotDirectory({directory,commit,runId,attempt,manifestSha256}){
 const root=resolve(directory);
 require(validDigest(manifestSha256),"missing independently verified manifest digest");
 const manifestPath=join(root,"tractorvs-github-shadow.json");
 require((await lstat(manifestPath)).isFile(),"manifest is not regular");
 require((await lstat(manifestPath)).size<=pilotBudget.manifestBytes,"manifest too large");
 const raw=await readFile(manifestPath);require(digest(raw)===manifestSha256,"manifest digest mismatch");
 const m=JSON.parse(raw);verifyPilotIdentity(m,{commit,runId,attempt});
 const {staticBytes,bundleBytes}=verifyPilotInventory(m);
 verifyPilotBundleLayout(m.workerFiles);
 require([m.config?.bytes,m.lock?.bytes].every(n=>Number.isSafeInteger(n)&&n>0&&n<=pilotBudget.staticFileBytes),"invalid metadata size");
 require(staticBytes+bundleBytes+raw.length+m.config.bytes+m.lock.bytes<=pilotBudget.extractedBytes,"unpacked archive exceeds pilot budget");
 for(const folder of ["dist","bundle"])require((await lstat(join(root,folder))).isDirectory(),"invalid artifact directory");
 require(equal(await inventory(join(root,"dist")),m.staticFiles),"static inventory mismatch");
 require(equal(await inventory(join(root,"bundle")),m.workerFiles),"bundle inventory mismatch");
 require(equal(await fileDigest(join(root,"wrangler.jsonc")),m.config)&&equal(await fileDigest(join(root,"package-lock.json")),m.lock),"config/lock digest mismatch");
 const cfg=JSON.parse(await readFile(join(root,"wrangler.jsonc"),"utf8"));
 require(cfg.name==="tractorvs-site"&&cfg.main==="./worker/index.js"&&cfg.assets?.directory==="./dist"&&cfg.assets?.binding==="ASSETS","unexpected production configuration");
 for(const path of releasePages)require(hasReleaseSha(await readFile(join(root,"dist",path),"utf8"),commit),"release marker mismatch: "+path);
 return {manifest:m,config:cfg,staticBytes,bundleBytes};
}
// Separate account is mandatory: account-scoped Workers Scripts Edit is not
// a worker-specific permission. This config is never passed to production.
export function isolatedConfig(cfg,account){
 require(typeof account==="string"&&/^[a-f0-9]{32}$/.test(account)&&account!==productionAccount,"separate pilot account required");
 require(typeof cfg.compatibility_date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(cfg.compatibility_date),"invalid compatibility date");
 return {name:pilotName,account_id:account,main:"./pilot-entry.mjs",compatibility_date:cfg.compatibility_date,workers_dev:false,preview_urls:true,no_bundle:true,find_additional_modules:true,rules:[{type:"ESModule",globs:["**/*.mjs","**/*.js"],fallthrough:true}],assets:{directory:"./dist",binding:"ASSETS",run_worker_first:true},observability:{enabled:false}};
}
export async function prepareIsolatedPilot(options){
 const proof=await verifyPilotDirectory(options);
 const root=resolve(options.directory),out=resolve(options.output);
 const rel=relative(root,out);require(rel===".."||rel.startsWith(".."+sep),"output must be outside source directory");
 const cfg=isolatedConfig(proof.config,options.account);
 // Fail closed if Wrangler's actual bundle layout has not been reviewed.
 verifyPilotBundleLayout(proof.manifest.workerFiles);
 // Existing verified _headers is retained byte-for-byte; wrapper overrides its response headers.
 require(!proof.manifest.staticFiles.some(x=>["_redirects","_worker.js",".assetsignore"].includes(x.path)),"special asset routing directives require review");
 await mkdir(out,{recursive:false});
 await cp(join(root,"dist"),join(out,"dist"),{recursive:true,errorOnExist:true,force:false});
 await mkdir(join(out,"bundle"));
 await copyFile(join(root,"bundle","index.js"),join(out,"bundle","index.mjs"));
 await copyFile(fileURLToPath(new URL("./github-isolated-pilot-entry.mjs",import.meta.url)),join(out,"pilot-entry.mjs"));
 require(equal(await inventory(join(out,"dist")),proof.manifest.staticFiles),"staged assets differ");
 require((await fileDigest(join(out,"bundle","index.mjs"))).sha256===proof.manifest.workerFiles.find(x=>x.path==="index.js").sha256,"staged Worker differs");
 await writeFile(join(out,"wrangler.json"),JSON.stringify(cfg,null,2)+"\n",{flag:"wx"});
 return {kind:"isolated-pilot-prepared",productionEligible:false,commit:options.commit,manifestSha256:options.manifestSha256,staticBytes:proof.staticBytes,bundleBytes:proof.bundleBytes,worker:pilotName};
}
