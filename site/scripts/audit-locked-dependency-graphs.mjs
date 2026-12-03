// Explicit read-only TEST-stage security evidence. Never modifies checkout,
// executes package lifecycle scripts, applies fixes, or deploys.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,copyFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {isolatedNpmEnvironment} from "./prepare-latest-lockfiles.mjs";
import {verifyRegistryIntegrity} from "./ci-lockfile-contract.mjs";
import {verifyLockParity} from "./dependency-version-audit.mjs";
import {runtimePolicy} from "./node-runtime-policy.mjs";

export function pinnedTool(source,name){
 const escaped=name.replace(/[.*+?^\x24{}()|[\]\\]/g,"\\$&");
 const pins=[...source.matchAll(new RegExp("(?:^|[\\s\"'\x60])"+escaped+"@([^\\s\"'\x60]+)","gm"))].map(m=>m[1]);
 if(!pins.length||pins.some(v=>!/^\d+\.\d+\.\d+$/.test(v))||new Set(pins).size!==1)throw Error("Missing or inconsistent exact QA pin: "+name);
 return name+"@"+pins[0];
}
const levels=["info","low","moderate","high","critical"];
export function validateAuditReport(report,status){
 const c=report?.metadata?.vulnerabilities;
 if(report?.error||!c||!report.vulnerabilities||typeof report.vulnerabilities!=="object"||Array.isArray(report.vulnerabilities)||
   [...levels,"total"].some(k=>!Number.isSafeInteger(c[k])||c[k]<0)||levels.reduce((n,k)=>n+c[k],0)!==c.total)
  throw Error("Incomplete or inconsistent npm audit evidence");
 const findings=Object.entries(report.vulnerabilities);
 if(findings.length!==c.total||levels.some(k=>findings.filter(([,v])=>v?.severity===k).length!==c[k]))
  throw Error("Audit findings do not match summary");
 const blocking=c.high+c.critical;
 if(status!==(blocking?1:0))throw Error("Unexpected audit process status: "+status);
 return {counts:Object.fromEntries([...levels,"total"].map(k=>[k,c[k]])),blocking,affected:findings.filter(([,v])=>["high","critical"].includes(v.severity)).map(([name,v])=>({name,severity:v.severity,range:v.range}))};
}
export function qaToolGraphs(read){
 const compare=read(".github/workflows/tractorvs-compare-live-browser-qa.yml");
 const access=read(".github/workflows/playwright-accessibility.yml");
 const performance=read(".github/workflows/mobile-performance-audit.yml");
 const playwright=pinnedTool(compare,"@playwright/test");
 if(playwright!==pinnedTool(access,"@playwright/test"))throw Error("Comparison and accessibility Playwright pins drift");
 return [
  {id:"qa-comparison",layout:"workspace",tools:[playwright]},
  {id:"qa-accessibility",layout:"workspace",tools:[playwright,pinnedTool(access,"@axe-core/playwright")]},
  {id:"qa-lighthouse",layout:"isolated",tools:[pinnedTool(performance,"lighthouse")]}
 ];
}

export function auditLockedGraphs(source,out){
 if(process.platform!=="linux"||process.versions.node!==runtimePolicy.ci)throw Error("Use pinned trusted Linux CI runtime");
 const read=p=>readFileSync(resolve(source,p),"utf8");
 const root=JSON.parse(read("package-lock.json")),site=JSON.parse(read("site/package-lock.json"));
 verifyRegistryIntegrity(root,"committed root");verifyRegistryIntegrity(site,"committed site");verifyLockParity(root,site);
 const graphs=[{id:"committed-workspace",layout:"workspace",tools:[]},{id:"committed-standalone",layout:"standalone",tools:[]},...qaToolGraphs(read)];
 mkdirSync(out,{recursive:true});
 const scratch=mkdtempSync(join(tmpdir(),"tractorvs-audit-graphs-")),home=join(scratch,"home");
 mkdirSync(home);
 const env=isolatedNpmEnvironment(scratch,home,process.env.PATH);
 function npm(cwd,args){
  const result=spawnSync("npm",args,{cwd,env,encoding:"utf8",timeout:180000,maxBuffer:16*1024*1024});
  if(result.error||result.status===null)throw Error("npm execution unavailable: "+String(result.error??result.signal));
  return result;
 }
 function setup(graph,cwd){
  mkdirSync(cwd,{recursive:true});
  if(graph.layout==="workspace"){
   mkdirSync(join(cwd,"site"));
   for(const p of ["package.json","package-lock.json","site/package.json","site/package-lock.json"])copyFileSync(resolve(source,p),join(cwd,p));
  }else if(graph.layout==="standalone"){
   for(const p of ["package.json","package-lock.json"])copyFileSync(resolve(source,"site",p),join(cwd,p));
  }else writeFileSync(join(cwd,"package.json"),JSON.stringify({name:"tractorvs-qa-lighthouse-audit",private:true,version:"0.0.0"})+"\n");
  if(graph.tools.length){
   const result=npm(cwd,["install","--package-lock-only","--ignore-scripts","--save-exact","--save-dev","--no-audit","--no-fund","--prefer-online",...graph.tools]);
   if(result.status!==0)throw Error("QA resolution failed: "+String(result.stderr).slice(-1600));
  }
 }
 const results=[];
 try{
  const version=npm(scratch,["--version"]);
  if(version.status!==0||version.stdout.trim()!==runtimePolicy.npm)throw Error("Wrong npm runtime");
  for(const graph of graphs){
   try{
    const cwd=join(scratch,graph.id);
    setup(graph,cwd);
    const bytes=readFileSync(join(cwd,"package-lock.json")),lock=JSON.parse(bytes);
    verifyRegistryIntegrity(lock,graph.id);
    for(const spec of graph.tools){
     const i=spec.lastIndexOf("@"),name=spec.slice(0,i),version=spec.slice(i+1);
     if(lock.packages[""]?.devDependencies?.[name]!==version||lock.packages["node_modules/"+name]?.version!==version)throw Error("QA direct pin drift: "+name);
    }
    const digest=createHash("sha256").update(bytes).digest("hex");
    writeFileSync(join(out,graph.id+"-lock.json"),bytes);
    const result=npm(cwd,["audit","--package-lock-only","--ignore-scripts","--audit-level=high","--json"]);
    writeFileSync(join(out,graph.id+"-audit.json"),result.stdout);
    const summary=validateAuditReport(JSON.parse(result.stdout),result.status);
    const row={...graph,sha256:digest,...summary,status:summary.blocking?"blocked":"passed"};
    results.push(row);console.log("AUDIT_GRAPH "+JSON.stringify(row));
   }catch(error){
    const row={...graph,status:"incomplete",reason:String(error.message??error).slice(0,400)};
    results.push(row);console.error("AUDIT_GRAPH "+JSON.stringify(row));
   }
  }
  writeFileSync(join(out,"locked-and-qa-audit-summary.json"),JSON.stringify(results,null,2)+"\n");
  if(results.length!==graphs.length||results.some(x=>x.status!=="passed"))throw Error("One or more required dependency graph audits blocked or incomplete");
  return results;
 }finally{rmSync(scratch,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(!process.argv[2])throw Error("Explicit evidence output directory required");
 auditLockedGraphs(resolve(import.meta.dirname,"../.."),resolve(process.argv[2]));
}
