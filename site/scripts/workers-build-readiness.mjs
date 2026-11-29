// Read-only GitHub check evidence, bound to the reviewed repository and SHA.
// A successful build is necessary here, but never substitutes for served SHA.
const API="https://api.github.com/repos/onuronkol2-collab/tractorcompare-data";
const SHA=/^[a-f0-9]{40}$/;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function classifyWorkersBuild(payload,sha){
 if(typeof sha!=="string"||!SHA.test(sha)||!Array.isArray(payload?.check_runs))throw Error("Invalid Workers build evidence");
 const matches=payload.check_runs.filter(x=>x?.name==="Workers Builds: tractorvs-site"&&x?.head_sha===sha&&x?.app?.slug==="cloudflare-workers-and-pages");
 if(!matches.length)return {status:"pending",reason:"check-not-reported"};
 // REST check-runs is ordered by latest first. Explicit ID selection also
 // avoids accepting an older success after a retry on the same SHA.
 const newest=matches.reduce((best,x)=>Number(x.id)>Number(best.id)?x:best);
 if(newest.status!=="completed")return {status:"pending",reason:"build-"+newest.status};
 return newest.conclusion==="success"?{status:"ready",checkId:newest.id}:{status:"failed",reason:"build-"+newest.conclusion,checkId:newest.id};
}
// The provider can label a build's initial receipt "production" before
// resolving that same external build UUID to a preview. A preview may retire
// only its own pending alias; it is never a successful production build.
function parseReceipt(c,sha){
 if(c?.name!=="Workers Builds: tractorvs-site"||c.head_sha!==sha||c.app?.id!==85455||c.app?.slug!=="cloudflare-workers-and-pages"||!Number.isSafeInteger(c.id))return null;
 try{
  const u=new URL(c.details_url);
  if(u.origin!=="https://dash.cloudflare.com"||u.username||u.password||u.search||u.hash)return null;
  const m=u.pathname.match(/^\/([a-f0-9]{32})\/workers\/services\/view\/tractorvs-site\/production\/(?:(previews)\/[^/]+\/)?builds\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
  return m?{c,account:m[1].toLowerCase(),preview:Boolean(m[2]),uuid:m[3].toLowerCase()}:null;
 }catch{return null;}
}
export function productionWorkersBuilds(checks,sha){
 if(!SHA.test(sha??"")||!Array.isArray(checks))throw Error("Invalid production Workers inventory");
 const groups=new Map();
 for(const c of checks){
  const r=parseReceipt(c,sha);if(!r)continue;
  const key=r.account+":"+r.uuid;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 const production=[];
 for(const receipts of groups.values()){
  const prod=receipts.filter(r=>!r.preview).sort((a,b)=>b.c.id-a.c.id);
  if(!prod.length)continue;
  const {c,uuid}=prod[0];
  const alias=receipts.some(r=>r.preview&&r.c.id>c.id&&r.c.status==="completed"&&r.c.conclusion==="success"&&
   c.status==="in_progress"&&c.conclusion==null&&c.completed_at==null&&!prod.some(p=>p.c.status==="completed")&&
   c.external_id===uuid&&r.c.external_id===uuid&&Number.isSafeInteger(c.check_suite?.id)&&c.check_suite.id===r.c.check_suite?.id&&
   Number.isFinite(Date.parse(c.started_at))&&Number.isFinite(Date.parse(r.c.completed_at))&&Date.parse(r.c.completed_at)>=Date.parse(c.started_at));
  if(!alias)production.push(c);
 }
 return production;
}
export function classifyProductionWorkersBuild(payload,sha){
 const builds=productionWorkersBuilds(payload?.check_runs,sha);
 if(!builds.length)return {status:"pending",reason:"production-check-not-reported"};
 if(builds.some(b=>b.status!=="completed"))return {status:"pending",reason:"production-build-active"};
 const newest=builds.sort((a,b)=>(Date.parse(b.started_at??b.completed_at)||0)-(Date.parse(a.started_at??a.completed_at)||0)||b.id-a.id)[0];
 if(newest.conclusion!=="success")return {status:"failed",reason:"production-build-"+newest.conclusion,checkId:newest.id};
 if(!Number.isFinite(Date.parse(newest.completed_at)))return {status:"pending",reason:"production-completion-unverified"};
 return {status:"ready",checkId:newest.id};
}
export async function readWorkersBuild({sha,token,fetchFn=fetch,production=false}={}){
 if(typeof sha!=="string"||!SHA.test(sha)||!token)throw Error("Invalid Workers build readiness configuration");
 const request=async query=>{
  const res=await fetchFn(API+"/commits/"+sha+"/check-runs?"+query,{redirect:"error",signal:AbortSignal.timeout(12000),headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"}});
  if(res.status===429||res.headers.get("retry-after")||res.headers.get("x-ratelimit-remaining")==="0")throw Error("GitHub check lookup rate limited; honor cooldown");
  if(!res.ok)throw Error("GitHub check lookup HTTP "+res.status);
  return {data:await res.json(),more:/rel="next"/.test(res.headers.get("link")??"")};
 };
 if(!production)return classifyWorkersBuild((await request("filter=latest&per_page=100")).data,sha);
 const checks=[];
 for(let page=1;page<=5;page++){
  const {data,more}=await request("filter=all&check_name="+encodeURIComponent("Workers Builds: tractorvs-site")+"&app_id=85455&per_page=100&page="+page);
  if(!Array.isArray(data?.check_runs))throw Error("Incomplete Workers production inventory");
  checks.push(...data.check_runs);
  if(!more)return classifyProductionWorkersBuild({check_runs:checks},sha);
 }
 throw Error("Workers production inventory pagination limit");
}
export async function waitForWorkersBuild({sha,token,fetchFn=fetch,pause=sleep,attempts=36,intervalMs=15000,log=()=>{}}={}){
 if(typeof sha!=="string"||!SHA.test(sha)||!token||!Number.isInteger(attempts)||attempts<1||attempts>36||!Number.isInteger(intervalMs)||intervalMs<0||intervalMs>15000)throw Error("Invalid Workers build readiness configuration");
 for(let attempt=1;attempt<=attempts;attempt++){
  const result=await readWorkersBuild({sha,token,fetchFn});
  log({attempt,sha,...result});
  if(result.status==="ready")return result;
  if(result.status==="failed")throw Error("PREVIEW_BUILD_FAILED: "+result.reason);
  if(attempt<attempts)await pause(intervalMs);
 }
 throw Error("PREVIEW_BUILD_PENDING: Cloudflare check did not report success; no remote image checks performed");
}
