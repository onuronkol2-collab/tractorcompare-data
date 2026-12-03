// Explicit offline benchmark only. No publishing, production networking or
// credential forwarding. The current exact registry index digest was checked
// against Microsoft's public registry. Never infer a digest for a newer version.
import {spawnSync} from "node:child_process";
import {readFileSync,mkdtempSync,copyFileSync,cpSync,existsSync,lstatSync,realpathSync,readdirSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {pathToFileURL} from "node:url";
import {randomUUID} from "node:crypto";
const REGISTRY="mcr.microsoft.com/playwright";
const IMAGES=Object.freeze({"1.65.1":"sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579"});
const projects=new Map([["chromium",["1/1"]],["firefox",["1/1"]],["webkit",["1/2","2/2"]],["mobile-chromium",["1/1"]]]);
export function verifiedContainerReference(versions){
 if(!Array.isArray(versions)||versions.length!==3||versions.some(v=>typeof v!=="string"||v!==versions[0])||!Object.hasOwn(IMAGES,versions[0]))throw Error("No verified official image for the exact installed Playwright version; retain native CI and verify the new registry digest");
 return REGISTRY+"@"+IMAGES[versions[0]];
}
export function validateContainerContext({event,mode,workers,actions,platform,arch,uid,gid,engineOrProject}){
 if(event!=="workflow_dispatch"||!["official-container","webkit-container"].includes(mode)||(mode==="webkit-container"&&engineOrProject!=="webkit")||workers!=="2"||actions!=="true"||platform!=="linux"||arch!=="x64"||
    !Number.isSafeInteger(uid)||uid<=0||!Number.isSafeInteger(gid)||gid<=0)throw Error("Container experiment requires explicit manual two-worker Linux x64 non-root GitHub runner");
}
const safePath=s=>typeof s==="string"&&s!=="/"&&s.startsWith("/")&&!/[\r\n,]/.test(s)&&resolve(s)===s;
export function containerRunArgs({image,versions,workspace,nodeDir,output,uid,gid,project,shard,name}){
 if(image!==verifiedContainerReference(versions)||!projects.get(project)?.includes(shard)||!/^tractorvs-browser-[a-f0-9-]{36}$/.test(name)||
    ![workspace,nodeDir,output].every(safePath)||!Number.isSafeInteger(uid)||uid<=0||!Number.isSafeInteger(gid)||gid<=0||
    output===workspace||output.startsWith(workspace+"/")||workspace===output||workspace.startsWith(output+"/")||
    nodeDir===workspace||nodeDir.startsWith(workspace+"/")||workspace.startsWith(nodeDir+"/")||
    nodeDir===output||nodeDir.startsWith(output+"/")||output.startsWith(nodeDir+"/"))throw Error("Invalid container experiment arguments");
 return ["run","--rm","--name",name,"--pull=never","--platform=linux/amd64","--init","--network=none","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges","--shm-size=1g","--tmpfs","/tmp:rw,nosuid,nodev,size=3g",
  "--user",uid+":"+gid,
  "--mount","type=bind,src="+workspace+",dst="+workspace+",readonly",
  "--mount","type=bind,src="+nodeDir+",dst=/tractorvs-node,readonly",
  "--mount","type=bind,src="+output+",dst=/tractorvs-output",
  "--workdir",workspace,
  "--env","CI=true","--env","HOME=/tmp","--env","PATH=/tractorvs-node:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
  "--env","PLAYWRIGHT_BROWSERS_PATH=/ms-playwright",
  "--env","TRACTORVS_BROWSER_JSON_REPORT=/tractorvs-output/timing.json",
  "--env","PLAYWRIGHT_HTML_OUTPUT_DIR=/tractorvs-output/html",
  "--entrypoint","/tractorvs-node/node",image,
  "./node_modules/@playwright/test/cli.js","test","--config","site/playwright.config.mjs","--project="+project,"--shard="+shard,"--workers=2","--output=/tractorvs-output/tests"];
}
export function validatePulledImage(image,inspection){
 if(!Object.values(IMAGES).some(d=>image===REGISTRY+"@"+d)||!inspection||inspection.Os!=="linux"||inspection.Architecture!=="amd64"||
    !Array.isArray(inspection.RepoDigests)||!inspection.RepoDigests.includes(image))throw Error("Official image digest/platform not verified locally");
}
function docker(args,{capture=false,timeout=240000}={}){
 const result=spawnSync("docker",args,{shell:false,timeout,encoding:"utf8",stdio:capture?["ignore","pipe","pipe"]:"inherit",maxBuffer:1024*1024});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error("Docker command failed: "+args[0]);
 return capture?result.stdout:undefined;
}
function installedVersions(root){
 return ["@playwright/test","playwright","playwright-core"].map(name=>JSON.parse(readFileSync(join(root,"node_modules",name,"package.json"),"utf8")).version);
}
function inspect(image){const a=JSON.parse(docker(["image","inspect",image],{capture:true}));if(!Array.isArray(a)||a.length!==1)throw Error("Ambiguous image inspection");validatePulledImage(image,a[0]);}
// Never copy symlinks or special nodes from the isolated test process into
// the host or artifact upload paths. Recurse without following any links.
export function assertRegularDiagnosticTree(source,{stat=lstatSync,list=readdirSync}={}){
 let seen=0;
 function walk(path){
  if(++seen>100000)throw Error("Unexpectedly large diagnostic tree");
  const info=stat(path);
  if(info.isSymbolicLink())throw Error("Unexpected diagnostic symlink");
  if(info.isDirectory()){for(const child of list(path))walk(join(path,child));}
  else if(!info.isFile())throw Error("Unexpected diagnostic special file");
 }
 walk(source);
}
function copyDiagnostic(source,target){
 if(!existsSync(source))return;
 assertRegularDiagnosticTree(source);
 if(existsSync(target))throw Error("Unexpected stale diagnostic output");
 cpSync(source,target,{recursive:true,dereference:false,verbatimSymlinks:true,errorOnExist:true,force:false});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [action,project,shard,workers]=process.argv.slice(2),env=process.env,uid=process.getuid?.(),gid=process.getgid?.();
 validateContainerContext({event:env.GITHUB_EVENT_NAME,mode:env.BROWSER_DEPENDENCY_MODE,workers:action==="pull"?env.BROWSER_WORKERS:workers,engineOrProject:action==="pull"?env.BROWSER_ENGINE:project,actions:env.GITHUB_ACTIONS,platform:process.platform,arch:process.arch,uid,gid});
 const root=realpathSync(process.cwd()),temp=realpathSync(env.RUNNER_TEMP);
 if(root!==realpathSync(env.GITHUB_WORKSPACE)||!["pull","test"].includes(action))throw Error("Unexpected benchmark workspace or action");
 const versions=installedVersions(root),image=verifiedContainerReference(versions);
 if(action==="pull"){
  const start=Date.now();docker(["pull","--platform=linux/amd64",image]);inspect(image);
  console.log("TRACTORVS_CONTAINER_IMAGE "+image+"; pull and inspect ms="+(Date.now()-start));
 }else{
  inspect(image);
  const nodeDir=dirname(realpathSync(process.execPath)),output=mkdtempSync(join(temp,"tractorvs-browser-container-"));
  const name="tractorvs-browser-"+randomUUID(),report=join(output,"timing.json"),expectedReport=join(temp,"tractorvs-browser-timing.json");
  if(env.TRACTORVS_BROWSER_JSON_REPORT!==expectedReport||existsSync(expectedReport))throw Error("Unexpected or stale benchmark report path");
  const args=containerRunArgs({image,versions,workspace:root,nodeDir,output,uid,gid,project,shard,name});
  let failure;
  try{docker(args,{timeout:15*60*1000});}catch(error){failure=error;}
  finally{
   // --rm normally removes it; explicitly clean up a timed-out invocation.
   spawnSync("docker",["rm","-f",name],{stdio:"ignore",shell:false,timeout:15000});
  }
  if(existsSync(report)&&lstatSync(report).isFile())copyFileSync(report,expectedReport);
  copyDiagnostic(join(output,"html"),join(root,"site","playwright-report"));
  copyDiagnostic(join(output,"tests"),join(root,"site","test-results"));
  if(failure)throw failure;
  if(!existsSync(expectedReport))throw Error("Container completed without a fresh actual Playwright report");
 }
}
