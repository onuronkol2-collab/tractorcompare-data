/** Static CI guard: Cloudflare settings are external, but repo commands/config must not drift. */
import {readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {verifyDependencyContract,verifyWorkerRouteContract,verifyRegistryIntegrity,verifyWranglerChain} from "./ci-lockfile-contract.mjs";
import {runtimePolicy,verifyRuntimeVersion} from "./node-runtime-policy.mjs";
const root=resolve(import.meta.dirname,"../../");
const load=(p)=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
const fail=(msg)=>{throw new Error("[TractorVS BUILD CONTRACT] "+msg);};
const actualNode = process.versions.node;
const actualNpm = execFileSync("npm", ["--version"], {encoding:"utf8"}).trim();
const expectedNode=process.argv.includes("--cloudflare-runtime")?runtimePolicy.cloudflare:runtimePolicy.ci;
verifyRuntimeVersion(actualNode,expectedNode);
if (actualNpm !== runtimePolicy.npm) fail("npm runtime version drift: " + actualNpm);
const repoPkg=load("package.json"),sitePkg=load("site/package.json");
const rootWrangler=load("wrangler.jsonc"),siteWrangler=load("site/wrangler.jsonc");
verifyWorkerRouteContract(rootWrangler,siteWrangler);
if(rootWrangler.compatibility_date!==siteWrangler.compatibility_date||rootWrangler.compatibility_date!=="2026-11-29")
 fail("Cloudflare Worker compatibility date drift");
for(const [label,pkg] of [["root",repoPkg],["site",sitePkg]]){
 if(pkg.packageManager!=="npm@12.2.3")fail(label+" package manager is not pinned");
 if(pkg.engines?.node!==">="+runtimePolicy.cloudflare||pkg.engines?.npm!==">=12.2.3")fail(label+" runtime engines are not pinned");
 if(!pkg.scripts["build:production"]||!pkg.scripts["deploy:verified"]||!pkg.scripts["build:cloudflare"])
  fail(label+" is missing release scripts");
 if(!pkg.scripts.deploy?.includes("deploy:verified"))fail(label+" legacy deploy script bypasses production safety gate");
}
for(const [label,cfg,expected] of [["root",rootWrangler,{main:"./site/worker/index.js",dir:"./site/dist"}],
  ["site",siteWrangler,{main:"./worker/index.js",dir:"./dist"}]]){
 if(cfg.name!=="tractorvs-site"||cfg.assets?.directory!==expected.dir||
   cfg.main!==expected.main||cfg.assets?.binding!=="ASSETS")
   fail(label+" Wrangler entrypoint/assets mismatch");
 const required=["/language/*","/api/visitor-country","/images/tractors/*"];
 for(const path of required)if(!cfg.assets?.run_worker_first?.includes(path))
  fail(label+" Worker misses "+path);
 if(["/","/*","*"].some(path=>cfg.assets?.run_worker_first?.includes(path)))
  fail(label+" canonical root must be statically served, not Worker-first");
}
for(const file of [".node-version","site/.node-version","site/.nvmrc"]){
 if(!existsSync(resolve(root,file))||readFileSync(resolve(root,file),"utf8").trim()!==runtimePolicy.cloudflare)
  fail("Node version pin is missing: "+file);
}
if(!existsSync(resolve(root,"site/scripts/production-release-gate.mjs")))
 fail("Missing production release gate.");
const repoLock=load("package-lock.json"),siteLock=load("site/package-lock.json");
verifyDependencyContract({sitePkg,repoLock,siteLock});
for(const [label,lock,name] of [
 ["root",repoLock,"tractorvs-repository"],["site",siteLock,"tractorvs-site"]
]){
 verifyRegistryIntegrity(lock,label);
 verifyWranglerChain(lock,label);
 if(lock.name!==name||lock.lockfileVersion!==3||!lock.packages)
  fail(label+" npm lockfile missing, invalid or created with wrong npm version");
 for(const [pkg,version] of [["astro","7.4.13"],["wrangler","4.170.0"],["vite","8.4.0"],["@astrojs/sitemap","3.7.6"]]){
  const resolved=lock.packages["node_modules/"+pkg]?.version;
  if(resolved!==version)fail(label+" resolved "+pkg+" version drift: "+resolved);
 }
 if(!lock.packages["node_modules/@astrojs/sitemap"]?.integrity)
  fail(label+" sitemap dependency lock missing integrity verification");
}
console.log("[TractorVS] Pinned npm v12 root and Cloudflare site lockfiles validated");
console.log("[TractorVS] CI Cloudflare build contract: both configs match, pinned Node/npm, safe release commands present");
