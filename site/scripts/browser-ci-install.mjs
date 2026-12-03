import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
const engines=new Set(["chromium","firefox","webkit"]);
const modes=new Set(["baseline","verified-preflight"]);
export function installBrowserWithVerifiedDeps({engine,mode,event},run){
 if(!engines.has(engine)||!modes.has(mode)||typeof run!=="function")throw Error("Invalid browser installation inputs");
 if(mode!=="baseline"&&event!=="workflow_dispatch")throw Error("Experimental dependency verification is manual only");
 const execute=args=>run(["playwright",...args]);
 // Dry-run nonzero/unsupported/missing dependencies always returns to the
 // complete standard installation. No dpkg edits, unsigned packages or
 // cached system libraries. A failed actual installation always fails CI.
 let route="full-install";
 if(mode==="verified-preflight"){
  let proof;
  try{proof=execute(["install-deps","--dry-run",engine]);}catch{proof=null;}
  // An unsupported platform may exit zero without checking packages.
  if(proof?.status===0&&typeof proof.stdout==="string"&&/^All system dependencies are installed\.$/m.test(proof.stdout))route="verified-present";
 }
 const status=execute(route==="verified-present"?["install",engine]:["install","--with-deps",engine]);
 if(status!==0)throw Error("Browser installation failed");
 return route;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [engine,mode]=process.argv.slice(2);
 const route=installBrowserWithVerifiedDeps({engine,mode,event:process.env.GITHUB_EVENT_NAME},args=>{
  // The tools are already installed at pinned versions by the workflow.
  const preflight=args[1]==="install-deps";
  const result=spawnSync("npx",["--no-install",...args],{stdio:preflight?["ignore","pipe","pipe"]:"inherit",encoding:preflight?"utf8":undefined,shell:false,timeout:preflight?60_000:8*60*1000,maxBuffer:1024*1024});
  if(result.error)throw result.error;
  if(preflight){
   if(result.stdout)process.stdout.write(result.stdout);
   if(result.stderr)process.stderr.write(result.stderr);
   return {status:result.status,stdout:result.stdout};
  }
  return result.status;
 });
 console.log("Browser dependency install route: "+route);
}
