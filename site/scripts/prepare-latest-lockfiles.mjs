// Explicit TEST-stage operation. Never mutates the repository, installs package
// scripts, deploys, or uses project credentials. Review generated lockfiles
// before transferring their exact bytes to the protected release candidate.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {runtimePolicy} from "./node-runtime-policy.mjs";
import {auditRegistry,registryInventory,verifyLockParity} from "./dependency-version-audit.mjs";
import {verifyDependencyContract,verifyRegistryIntegrity,verifyWranglerChain} from "./ci-lockfile-contract.mjs";

// npm refuses to load the same pathname at two configuration levels.
export function isolatedNpmEnvironment(scratch,home,pathValue){
 const user=join(scratch,"user.npmrc"),global=join(scratch,"global.npmrc");
 writeFileSync(user,"");writeFileSync(global,"");
 return {PATH:pathValue??"/usr/bin:/bin",HOME:home,TMPDIR:scratch,CI:"true",LANG:"C.UTF-8",npm_config_userconfig:user,npm_config_globalconfig:global,npm_config_cache:join(scratch,"cache"),npm_config_registry:"https://registry.npmjs.org/",npm_config_ignore_scripts:"true",npm_config_strict_ssl:"true"};
}
export function solverArgs(){return ["update","--package-lock-only","--ignore-scripts","--no-audit","--no-fund","--prefer-online","--registry=https://registry.npmjs.org/","--strict-ssl=true","--lockfile-version=3"];}
export function diffLockVersions(before,after){
 const b=before.packages,a=after.packages;
 return [...new Set([...Object.keys(b),...Object.keys(a)])].filter(k=>k.includes("node_modules/")&&(b[k]?.version!==a[k]?.version||b[k]?.integrity!==a[k]?.integrity||b[k]?.resolved!==a[k]?.resolved)).sort().map(path=>({path,from:b[path]?.version??null,to:a[path]?.version??null,integrityChanged:b[path]?.integrity!==a[path]?.integrity}));
}
function assertStableDirect(manifest,report){
 for(const [name,version] of Object.entries({...manifest.dependencies,...manifest.devDependencies})){
  const row=report.items.find(x=>x.name===name);
  if(!row||row.status==="unverified"||row.latest!==version)throw Error("Direct dependency "+name+" requires explicit latest-version and compatibility review; pinned="+version+" latest="+(row?.latest??"unverified"));
 }
}
function validate(root,site,manifest){
 verifyRegistryIntegrity(root,"root");verifyRegistryIntegrity(site,"site");
 verifyDependencyContract({sitePkg:manifest,repoLock:root,siteLock:site});
 verifyWranglerChain(root,"root");verifyWranglerChain(site,"site");
 return verifyLockParity(root,site);
}
export async function prepareLatest(source){
 if(process.platform!=="linux")throw Error("Use the trusted Linux npm runner");
 const read=p=>readFileSync(resolve(source,p),"utf8"),parse=p=>JSON.parse(read(p));
 const rootPkg=parse("package.json"),sitePkg=parse("site/package.json");
 const expectedNode=runtimePolicy.ci;
 const expectedNpm=rootPkg.packageManager?.match(/^npm@(\d+\.\d+\.\d+)$/)?.[1];
 if(!expectedNode||!expectedNpm||process.versions.node!==expectedNode)throw Error("Wrong Node runtime");
 const oldRoot=parse("package-lock.json"),oldSite=parse("site/package-lock.json");
 validate(oldRoot,oldSite,sitePkg);
 const before=await auditRegistry(registryInventory({root:oldRoot,site:oldSite}));
 if(!before.complete)throw Error("Registry scan incomplete; no lock refresh attempted");
 assertStableDirect(sitePkg,before);
 const scratch=mkdtempSync(join(tmpdir(),"tractorvs-latest-"));
 const workspace=join(scratch,"workspace"),standalone=join(scratch,"standalone"),home=join(scratch,"home");
 for(const path of [join(workspace,"site"),standalone,home])mkdirSync(path,{recursive:true});
 const env=isolatedNpmEnvironment(scratch,home,process.env.PATH);
 function npm(cwd,args){
  const result=spawnSync("npm",args,{cwd,env,encoding:"utf8",timeout:240000,maxBuffer:8*1024*1024});
  if(result.error||result.status!==0)throw Error("npm failed: "+String(result.error??result.stderr??result.status).slice(-2000));
  return result.stdout;
 }
 if(npm(workspace,["--version"]).trim()!==expectedNpm)throw Error("Wrong npm runtime");
 const inputs=[[join(workspace,"package.json"),read("package.json")],[join(workspace,"site/package.json"),read("site/package.json")],[join(workspace,"package-lock.json"),read("package-lock.json")],[join(standalone,"package.json"),read("site/package.json")],[join(standalone,"package-lock.json"),read("site/package-lock.json")]];
 for(const [path,content] of inputs)writeFileSync(path,content);
 npm(workspace,solverArgs());npm(standalone,[...solverArgs(),"--workspaces=false"]);
 for(const [path,content] of inputs.filter(([p])=>p.endsWith("/package.json")))if(readFileSync(path,"utf8")!==content)throw Error("Unexpected manifest mutation: "+path);
 const root=JSON.parse(readFileSync(join(workspace,"package-lock.json"),"utf8")),site=JSON.parse(readFileSync(join(standalone,"package-lock.json"),"utf8"));
 const records=validate(root,site,sitePkg);
 const after=await auditRegistry(registryInventory({root,site}));
 if(!after.complete)throw Error("Post-resolution registry scan incomplete; do not promote generated locks");
 assertStableDirect(sitePkg,after);
 const report={scratch,records,before:before.counts,after:after.counts,changes:diffLockVersions(oldRoot,root),remaining:after.items.filter(x=>x.status!=="matches-latest"),status:"prepared-not-tested",next:"review graph and remaining parent ranges; npm ci, npm outdated --all --json, npm audit --json, typecheck and all protected TEST gates"};
 writeFileSync(join(scratch,"review-report.json"),JSON.stringify(report,null,2)+"\n");
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const report=await prepareLatest(resolve(import.meta.dirname,"../.."));
 console.log(JSON.stringify(report,null,2));
}
