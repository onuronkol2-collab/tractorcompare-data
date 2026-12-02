// Shadow evidence only. No credentials, provider API calls or deployment.
import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {lstat,readdir,readFile,writeFile} from "node:fs/promises";
import {resolve,join,relative,sep,basename} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {hasReleaseSha,verifiedReleaseSha} from "../src/lib/release-provenance.mjs";
const repo="onuronkol2-collab/tractorcompare-data";
const workflow=repo+"/.github/workflows/tractorvs-production-release-check.yml@";
const pilotWorkflow=repo+"/.github/workflows/tractorvs-github-pilot-package.yml@refs/heads/main";
const locales=["","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
export const releasePages=Object.freeze(locales.flatMap(l=>["","tractors","compare"].map(p=>[l,p,"index.html"].filter(Boolean).join("/"))));
const require=(v,m)=>{if(!v)throw Error("[GitHub shadow] "+m);};
export function shadowIdentity(env,checkout){
 const sha=verifiedReleaseSha(checkout);
 require(sha&&sha===checkout&&sha===env.GITHUB_SHA,"checkout SHA differs from event SHA");
 require(env.GITHUB_ACTIONS==="true"&&env.GITHUB_REPOSITORY===repo&&(env.GITHUB_WORKFLOW_REF?.startsWith(workflow)||(env.GITHUB_WORKFLOW_REF===pilotWorkflow&&env.GITHUB_EVENT_NAME==="workflow_dispatch"&&env.GITHUB_REF==="refs/heads/main")),"unexpected builder identity");
 require(["push","pull_request","workflow_dispatch"].includes(env.GITHUB_EVENT_NAME),"unsupported event");
 const main=env.GITHUB_REF==="refs/heads/main";
 require(env.GITHUB_EVENT_NAME==="pull_request"?/^refs\/pull\/[1-9][0-9]*\/merge$/.test(env.GITHUB_REF??""):main,"unexpected ref");
 require(/^[1-9][0-9]*$/.test(env.GITHUB_RUN_ID??"")&&/^[1-9][0-9]*$/.test(env.GITHUB_RUN_ATTEMPT??""),"missing run identity");
 return {repository:repo,workflowRef:env.GITHUB_WORKFLOW_REF,commit:sha,event:env.GITHUB_EVENT_NAME,ref:env.GITHUB_REF,runId:env.GITHUB_RUN_ID,attempt:env.GITHUB_RUN_ATTEMPT,productionEligible:false,kind:"shadow-no-deploy"};
}
async function digest(path){
 const hash=createHash("sha256");let bytes=0;
 for await(const chunk of createReadStream(path)){bytes+=chunk.length;hash.update(chunk);}
 return {sha256:hash.digest("hex"),bytes};
}
export async function inventory(root){
 const files=[];const top=resolve(root);
 require((await lstat(top)).isDirectory(),"inventory root not directory");
 async function visit(dir){
  for(const entry of (await readdir(dir)).sort()){
   const path=join(dir,entry),st=await lstat(path);
   require(!st.isSymbolicLink(),"symlink prohibited");
   if(st.isDirectory())await visit(path);
   else{
    require(st.isFile(),"nonregular file prohibited");
    const name=relative(top,path).split(sep).join("/");
    require(!name.includes("\\")&&!/[\u0000-\u001f]/.test(name),"unsafe relative path");
    files.push({path:name,...await digest(path)});
   }
  }
 }
 await visit(top);
 require(files.length>0,"empty inventory");
 return files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
export async function makeShadowEvidence({env,checkout,dist,bundle,config,lock,now}){
 const identity=shadowIdentity(env,checkout);
 for(const path of releasePages){
  const file=join(dist,path);
  require((await lstat(file)).isFile()&&hasReleaseSha(await readFile(file,"utf8"),identity.commit),"missing, duplicate or wrong release marker: "+path);
 }
 const staticFiles=await inventory(dist),workerFiles=await inventory(bundle);
 const configStat=await lstat(config),lockStat=await lstat(lock);
 require(configStat.isFile()&&lockStat.isFile(),"config/lock must be regular files");
 const cfg=JSON.parse(await readFile(config,"utf8"));
 require(cfg.name==="tractorvs-site"&&cfg.main==="./worker/index.js"&&cfg.assets?.directory==="./dist"&&cfg.assets?.binding==="ASSETS","unexpected worker configuration");
 const manifest={schema:1,...identity,node:process.versions.node,npm:env.TRACTORVS_SHADOW_NPM,createdAt:now,releasePages:releasePages.length,config:await digest(config),lock:await digest(lock),staticFiles,workerFiles};
 const bytes=JSON.stringify(manifest,null,2)+"\n";
 return {manifest,bytes,sha256:createHash("sha256").update(bytes).digest("hex")};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=resolve(import.meta.dirname,"../.."),site=join(root,"site");
 const checkout=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
 const env={...process.env,TRACTORVS_SHADOW_NPM:execFileSync("npm",["--version"],{encoding:"utf8"}).trim()};
 const out=resolve(process.env.RUNNER_TEMP??"");
 require(process.env.RUNNER_TEMP&&basename(out)!=="","missing runner temp");
 const result=await makeShadowEvidence({env,checkout,dist:join(site,"dist"),bundle:join(root,".wrangler-production-audit"),config:join(site,"wrangler.jsonc"),lock:join(root,"package-lock.json"),now:new Date().toISOString()});
 await writeFile(join(out,"tractorvs-github-shadow.json"),result.bytes,{flag:"wx"});
 await writeFile(join(out,"tractorvs-github-shadow.sha256"),result.sha256+"  tractorvs-github-shadow.json\n",{flag:"wx"});
 console.log("TRACTORVS_GITHUB_SHADOW "+JSON.stringify({commit:checkout,runId:result.manifest.runId,attempt:result.manifest.attempt,releasePages:result.manifest.releasePages,staticFiles:result.manifest.staticFiles.length,workerFiles:result.manifest.workerFiles.length,manifestSha256:result.sha256,productionEligible:false}));
}
