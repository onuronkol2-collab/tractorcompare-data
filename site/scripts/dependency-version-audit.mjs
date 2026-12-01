// Explicit read-only audit: no install, release, credentials, or mutation.
// Dist-tags identify published latest; npm's solver is still required to
// determine the newest compatible version for each parent dependency range.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {verifyRegistryIntegrity} from "./ci-lockfile-contract.mjs";
const namePattern=/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/;
const stablePattern=/^\d+\.\d+\.\d+$/;
export function registryInventory(locks){
 const inventory=new Map();
 for(const [label,lock] of Object.entries(locks)){
  verifyRegistryIntegrity(lock,label);
  for(const [key,p] of Object.entries(lock.packages)){
   if(!/(^|\/)node_modules\//.test(key)||p.link)continue;
   const name=key.split("node_modules/").at(-1);
   if(!namePattern.test(name)||typeof p.version!=="string")throw Error("Invalid public npm record: "+key);
   if(!inventory.has(name))inventory.set(name,{name,versions:new Set(),records:[],requirements:[]});
   const x=inventory.get(name);x.versions.add(p.version);x.records.push({lock:label,path:key,version:p.version});
  }
 }
 for(const [label,lock] of Object.entries(locks)){
  for(const [key,p] of Object.entries(lock.packages)){
   for(const field of ["dependencies","devDependencies","optionalDependencies","peerDependencies"]){
    for(const [name,range] of Object.entries(p[field]||{})){
     if(inventory.has(name))inventory.get(name).requirements.push({lock:label,parent:key||"(root)",kind:field,range});
    }
   }
  }
 }
 return [...inventory.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>({...x,versions:[...x.versions].sort()}));
}
export function classifyTag(item,tags){
 if(typeof tags?.latest!=="string"||!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(tags.latest))throw Error("Missing or invalid latest tag");
 const latest=tags.latest;
 const status=item.versions.every(v=>v===latest)?"matches-latest":!stablePattern.test(latest)?"prerelease-tag-review":"different-from-latest";
 return {name:item.name,versions:item.versions,latest,status,requirements:status==="matches-latest"?undefined:item.requirements,records:status==="matches-latest"?undefined:item.records};
}
export async function auditRegistry(inventory,{fetcher=globalThis.fetch,concurrency=4}={}){
 if(!Number.isInteger(concurrency)||concurrency<1||concurrency>6)throw Error("Invalid audit concurrency");
 if(inventory.length>2000)throw Error("Unexpected registry inventory size");
 const results=new Array(inventory.length);let cursor=0,halt=null;
 async function worker(){
  while(!halt&&cursor<inventory.length){
   const i=cursor++,item=inventory[i];
   try{
    if(!namePattern.test(item.name))throw Error("Invalid package name");
    const url="https://registry.npmjs.org/-/package/"+encodeURIComponent(item.name)+"/dist-tags";
    const res=await fetcher(url,{headers:{Accept:"application/json"},redirect:"error",credentials:"omit",signal:AbortSignal.timeout(12000)});
    if(!res.ok){if(res.status===429||res.status===403)halt="registry access/rate limit "+res.status;throw Error("HTTP "+res.status)}
    results[i]=classifyTag(item,await res.json());
   }catch(e){results[i]={name:item.name,versions:item.versions,status:"unverified",reason:String(e.message||e).slice(0,160)}}
  }
 }
 await Promise.all(Array.from({length:Math.min(concurrency,inventory.length)},()=>worker()));
 const items=Array.from({length:inventory.length},(_,i)=>results[i]??{name:inventory[i].name,versions:inventory[i].versions,status:"unverified",reason:halt||"not scanned"});
 const counts={};for(const row of items)counts[row.status]=(counts[row.status]||0)+1;
 return {complete:!items.some(x=>x.status==="unverified"),halt,uniquePackages:inventory.length,counts,items};
}
export function verifyLockParity(root,site){
 const records=l=>new Map(Object.entries(l.packages).filter(([k,p])=>/(^|\/)node_modules\//.test(k)&&!p.link).map(([k,p])=>[k,[p.version,p.resolved,p.integrity]]));
 const a=records(root),b=records(site);
 if(a.size!==b.size)throw Error("root/site registry inventory drift");
 for(const [k,v] of a){if(JSON.stringify(v)!==JSON.stringify(b.get(k)))throw Error("root/site registry resolution drift: "+k)}
 return a.size;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const root=resolve(import.meta.dirname,"../.."),read=p=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
 const locks={root:read("package-lock.json"),site:read("site/package-lock.json")};
 const count=verifyLockParity(locks.root,locks.site);
 const report=await auditRegistry(registryInventory(locks));
 console.log(JSON.stringify({generatedAt:new Date().toISOString(),registryRecordsPerLock:count,...report},null,2));
 if(!report.complete)process.exitCode=2;
}
