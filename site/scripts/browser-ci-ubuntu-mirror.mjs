// Manual-only experiment: reorder the three known GitHub hosted Ubuntu
// mirrors. Never modify trust anchors, package suites, APT verification,
// installed dependency set or third-party repositories. Native signed install.
import {spawnSync} from "node:child_process";
import {lstatSync,readFileSync,writeFileSync,mkdtempSync,rmSync,realpathSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
export const MIRROR_POLICY="ubuntu-canonical-first-v1";
const MIRROR_FILE="/etc/apt/apt-mirrors.txt";
const AZURE="http://azure.archive.ubuntu.com/ubuntu/";
const ARCHIVE="https://archive.ubuntu.com/ubuntu/";
const SECURITY="https://security.ubuntu.com/ubuntu/";
const ORIGINAL=new Map([[AZURE,1],[ARCHIVE,2],[SECURITY,3]]);
const engines=new Set(["chromium","firefox","webkit"]);
export function prioritizeCanonicalMirrors(input){
 if(typeof input!=="string"||input.length>4096||input.includes("\r"))throw Error("Unexpected hosted mirror list");
 const rows=input.split("\n").map(line=>line.trim()).filter(Boolean),seen=new Set();
 if(rows.length!==3)throw Error("Unexpected hosted mirror count");
 for(const row of rows){
  const match=/^(\S+)\s+priority:([123])$/.exec(row);
  if(!match||!ORIGINAL.has(match[1])||ORIGINAL.get(match[1])!==Number(match[2])||seen.has(match[1]))throw Error("Unrecognized hosted mirror configuration; do not rewrite");
  seen.add(match[1]);
 }
 // APT's own mirror transport retains fallbacks and validates every package
 // with the original signed Ubuntu sources. Prefer existing HTTPS endpoints.
 return ARCHIVE+"\tpriority:1\n"+SECURITY+"\tpriority:2\n"+AZURE+"\tpriority:3\n";
}
export function validateMirrorContext({event,mode,workers,actions,platform,arch,uid,engine,osRelease,sources}){
 if(event!=="workflow_dispatch"||mode!=="ubuntu-mirror"||workers!=="2"||actions!=="true"||platform!=="linux"||arch!=="x64"||!Number.isSafeInteger(uid)||uid<=0||!engines.has(engine))throw Error("Mirror experiment requires a manual non-root two-worker Linux x64 hosted runner");
 if(!/^ID=(?:"ubuntu"|ubuntu)$/m.test(osRelease)||!/^VERSION_ID=(?:"24\.04"|24\.04)$/m.test(osRelease))throw Error("Unexpected Ubuntu version");
 if(!/^URIs:\s+mirror\+file:\/etc\/apt\/apt-mirrors\.txt\s*$/m.test(sources)||
    !/^Signed-By:\s+\/usr\/share\/keyrings\/ubuntu-archive-keyring\.gpg\s*$/m.test(sources)||
    /^\s*(?:Trusted|Allow-Insecure|Allow-Weak|Allow-Downgrade-To-Insecure):\s*(?:yes|true|1)\s*$/im.test(sources))throw Error("Expected signed Ubuntu mirror source missing");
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
 validateMirrorContext({event:e.GITHUB_EVENT_NAME,mode:e.BROWSER_DEPENDENCY_MODE,workers:e.BROWSER_WORKERS,actions:e.GITHUB_ACTIONS,platform:process.platform,arch:process.arch,uid:process.getuid?.(),engine,osRelease:readFileSync("/etc/os-release","utf8"),sources:readFileSync("/etc/apt/sources.list.d/ubuntu.sources","utf8")});
 if(realpathSync(process.cwd())!==realpathSync(e.GITHUB_WORKSPACE))throw Error("Unexpected workspace");
 const stat=lstatSync(MIRROR_FILE);
 if(!stat.isFile()||stat.uid!==0||stat.gid!==0||(stat.mode&0o022)!==0)throw Error("Unexpected hosted mirror file ownership or type");
 const original=readFileSync(MIRROR_FILE,"utf8"),tmp=mkdtempSync(join(realpathSync(e.RUNNER_TEMP),"tractorvs-apt-mirror-")),candidate=resolve(tmp,"mirrors.txt");
 const start=Date.now();
 try{
  const route=withCanonicalMirrors({original,replace:content=>{
   writeFileSync(candidate,content,{mode:0o600});
   call("sudo",["-n","install","-o","root","-g","root","-m",(stat.mode&0o777).toString(8),candidate,MIRROR_FILE]);
   if(readFileSync(MIRROR_FILE,"utf8")!==content)throw Error("Mirror configuration verification failed");
  },install:()=>call("npx",["--no-install","playwright","install","--with-deps",engine])});
  console.log("TRACTORVS_APT_MIRROR "+JSON.stringify({policy:route,engine,elapsedMs:Date.now()-start,restored:true}));
 }finally{rmSync(tmp,{recursive:true,force:true});}
}
