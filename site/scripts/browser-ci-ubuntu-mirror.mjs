// Manual-only experiment: reorder the three known GitHub hosted Ubuntu
// mirrors. Never modify trust anchors, package suites, APT verification,
// installed dependency set or third-party repositories. Native signed install.
import {spawnSync} from "node:child_process";
import {lstatSync,readFileSync,writeFileSync,mkdtempSync,rmSync,realpathSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
export const MIRROR_POLICY="ubuntu-canonical-first-v1";
const MIRROR_FILE="/etc/apt/apt-mirrors.txt",SOURCE_FILE="/etc/apt/sources.list.d/ubuntu.sources";
const AZURE="http://azure.archive.ubuntu.com/ubuntu/";
const AWS="http://us-east-2.ec2.archive.ubuntu.com/ubuntu/";
const ARCHIVE="https://archive.ubuntu.com/ubuntu/";
const SECURITY="https://security.ubuntu.com/ubuntu/";
const primaries=new Set([AZURE,AWS]);
const sha256=text=>createHash("sha256").update(text).digest("hex");
const fullSha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const engines=new Set(["chromium","firefox","webkit"]);
// The hosted upstream supports exactly Azure or us-east-2 AWS primary
// followed by its two HTTPS fallback endpoints. A two-entry list is already
// canonical-first and would not be a distinct experiment.
export function hostedMirrorPrimary(input){
 if(typeof input!=="string"||input.length>4096||input.includes("\r"))throw Error("Unexpected hosted mirror list");
 const rows=input.split("\n").map(line=>line.trim()).filter(Boolean),byPriority=new Map(),seen=new Set();
 if(rows.length!==3)throw Error("Unexpected hosted mirror count; existing two-entry layout is not a distinct pilot");
 for(const row of rows){
  const match=/^(\S+)\s+priority:([123])$/.exec(row);
  if(!match||seen.has(match[1])||byPriority.has(Number(match[2])))throw Error("Unrecognized hosted mirror configuration; do not rewrite");
  seen.add(match[1]);byPriority.set(Number(match[2]),match[1]);
 }
 const primary=byPriority.get(1);
 if(!primaries.has(primary)||byPriority.get(2)!==ARCHIVE||byPriority.get(3)!==SECURITY)throw Error("Unrecognized hosted mirror configuration; do not rewrite");
 return primary;
}
export function prioritizeCanonicalMirrors(input){
 const primary=hostedMirrorPrimary(input);
 return ARCHIVE+"\tpriority:1\n"+SECURITY+"\tpriority:2\n"+primary+"\tpriority:3\n";
}
// Validate every active Ubuntu source stanza, not just matching lines that
// might belong to different stanzas. Only the existing hosted mirror source
// is eligible; never alter any source stanza or security-related APT setting.
export function validateSignedUbuntuSources(sources){
 if(typeof sources!=="string"||!sources.length||sources.length>32768)throw Error("Invalid Ubuntu source file");
 const suites=new Set(),allowedSuites=new Set(["noble","noble-updates","noble-backports","noble-security"]);
 let count=0;
 for(const block of sources.replaceAll("\r\n","\n").split(/\n\s*\n/)){
  const lines=block.split("\n").filter(l=>l.trim()&&!l.trimStart().startsWith("#"));
  if(!lines.length)continue;
  const fields=new Map();
  for(const line of lines){
   const m=/^([A-Za-z][A-Za-z0-9-]*):\s*(\S.*?)\s*$/.exec(line);
   if(!m||fields.has(m[1].toLowerCase()))throw Error("Unexpected Ubuntu source field layout");
   fields.set(m[1].toLowerCase(),m[2]);
  }
  if(fields.get("enabled")==="no")continue;
  if(fields.has("enabled")&&fields.get("enabled")!=="yes")throw Error("Unexpected source enabled state");
  if(fields.get("uris")!=="mirror+file:/etc/apt/apt-mirrors.txt"||fields.get("signed-by")!=="/usr/share/keyrings/ubuntu-archive-keyring.gpg"||
     fields.get("types")!=="deb")throw Error("Expected signed Ubuntu mirror source missing");
  for(const key of ["trusted","allow-insecure","allow-weak","allow-downgrade-to-insecure"])
   if(fields.has(key)&&fields.get(key).toLowerCase()!=="no")throw Error("Unexpected source trust override");
  for(const key of ["check-valid-until","check-date"])
   if(fields.has(key)&&fields.get(key).toLowerCase()!=="yes")throw Error("Unexpected source validity override");
  const entries=fields.get("suites")?.split(/\s+/)??[];
  if(!entries.length||entries.some(x=>!allowedSuites.has(x)))throw Error("Unexpected Ubuntu source suite");
  for(const entry of entries)suites.add(entry);
  count++;
 }
 if(!count||!suites.has("noble")||!suites.has("noble-security"))throw Error("Missing signed Noble base or security source");
}
export function verifyMirrorInstallReceipt(receipt,{runId,attempt,headSha,engine,mirrorText,sources}={}){
 if(!receipt||receipt.schema!==1||receipt.policy!==MIRROR_POLICY||receipt.runId!==runId||receipt.attempt!==attempt||
    !Number.isSafeInteger(runId)||runId<=0||!Number.isSafeInteger(attempt)||attempt<=0||!fullSha(headSha)||receipt.headSha!==headSha||
    !engines.has(engine)||receipt.engine!==engine||receipt.restored!==true||!Number.isFinite(receipt.elapsedMs)||receipt.elapsedMs<=0)throw Error("Missing or mismatched actual mirror installation receipt");
 validateSignedUbuntuSources(sources);
 if(receipt.primary!==hostedMirrorPrimary(mirrorText)||receipt.originalMirrorSha256!==sha256(mirrorText)||
    receipt.restoredMirrorSha256!==receipt.originalMirrorSha256||receipt.originalSourceSha256!==sha256(sources)||
    receipt.restoredSourceSha256!==receipt.originalSourceSha256)throw Error("Mirror installation/restoration evidence does not match current source files");
 return {mirrorPolicy:MIRROR_POLICY,mirrorPrimary:receipt.primary,mirrorLayoutSha256:receipt.originalMirrorSha256,mirrorSourceSha256:receipt.originalSourceSha256};
}
export function validateMirrorContext({event,mode,workers,actions,platform,arch,uid,engine,osRelease,sources}){
 if(event!=="workflow_dispatch"||mode!=="ubuntu-mirror"||workers!=="2"||actions!=="true"||platform!=="linux"||arch!=="x64"||!Number.isSafeInteger(uid)||uid<=0||!engines.has(engine))throw Error("Mirror experiment requires a manual non-root two-worker Linux x64 hosted runner");
 if(!/^ID=(?:"ubuntu"|ubuntu)$/m.test(osRelease)||!/^VERSION_ID=(?:"24\.04"|24\.04)$/m.test(osRelease))throw Error("Unexpected Ubuntu version");
 validateSignedUbuntuSources(sources);
}
export function withCanonicalMirrors({original,replace,install}){
 if(typeof replace!=="function"||typeof install!=="function")throw Error("Missing mirror callbacks");
 const updated=prioritizeCanonicalMirrors(original);
 let result;
 try{replace(updated);result=install();if(result!==0)throw Error("Full Playwright browser and system dependency installation failed");}
 finally{replace(original);}
 return MIRROR_POLICY;
}
function call(command,args,{capture=false}={}){
 const result=spawnSync(command,args,{shell:false,encoding:"utf8",stdio:capture?["ignore","pipe","pipe"]:"inherit",maxBuffer:1024*1024});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error(command+" failed with status "+result.status);
 return capture?result.stdout:0;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [engine]=process.argv.slice(2),e=process.env;
 validateMirrorContext({event:e.GITHUB_EVENT_NAME,mode:e.BROWSER_DEPENDENCY_MODE,workers:e.BROWSER_WORKERS,actions:e.GITHUB_ACTIONS,platform:process.platform,arch:process.arch,uid:process.getuid?.(),engine,osRelease:readFileSync("/etc/os-release","utf8"),sources:readFileSync(SOURCE_FILE,"utf8")});
 if(realpathSync(process.cwd())!==realpathSync(e.GITHUB_WORKSPACE))throw Error("Unexpected workspace");
 const stat=lstatSync(MIRROR_FILE);
 if(!stat.isFile()||stat.uid!==0||stat.gid!==0||(stat.mode&0o022)!==0)throw Error("Unexpected hosted mirror file ownership or type");
 const original=readFileSync(MIRROR_FILE,"utf8"),originalSource=readFileSync(SOURCE_FILE,"utf8"),primary=hostedMirrorPrimary(original),tmp=mkdtempSync(join(realpathSync(e.RUNNER_TEMP),"tractorvs-apt-mirror-")),candidate=resolve(tmp,"mirrors.txt");
 const start=Date.now();
 try{
  const route=withCanonicalMirrors({original,replace:content=>{
   writeFileSync(candidate,content,{mode:0o600});
   call("sudo",["-n","install","-o","root","-g","root","-m",(stat.mode&0o777).toString(8),candidate,MIRROR_FILE]);
   if(readFileSync(MIRROR_FILE,"utf8")!==content)throw Error("Mirror configuration verification failed");
  },install:()=>call("npx",["--no-install","playwright","install","--with-deps",engine])});
  const restoredMirror=readFileSync(MIRROR_FILE,"utf8"),restoredSource=readFileSync(SOURCE_FILE,"utf8");
  if(restoredMirror!==original||restoredSource!==originalSource)throw Error("Original signed source or mirror file changed during installation");
  const receipt={schema:1,policy:route,engine,runId:Number(e.GITHUB_RUN_ID),attempt:Number(e.GITHUB_RUN_ATTEMPT),headSha:e.GITHUB_SHA,primary,
   elapsedMs:Date.now()-start,restored:true,originalMirrorSha256:sha256(original),restoredMirrorSha256:sha256(restoredMirror),originalSourceSha256:sha256(originalSource),restoredSourceSha256:sha256(restoredSource)};
  verifyMirrorInstallReceipt(receipt,{runId:receipt.runId,attempt:receipt.attempt,headSha:receipt.headSha,engine,mirrorText:restoredMirror,sources:restoredSource});
  writeFileSync(join(realpathSync(e.RUNNER_TEMP),"tractorvs-apt-mirror-receipt.json"),JSON.stringify(receipt,null,2)+"\n",{flag:"wx",mode:0o600});
  console.log("TRACTORVS_APT_MIRROR "+JSON.stringify(receipt));
 }finally{rmSync(tmp,{recursive:true,force:true});}
}
