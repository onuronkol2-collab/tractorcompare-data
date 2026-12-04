// Trusted main only: independently re-render the exact immutable sitemap
// transition after browser QA. Never reads/executes candidate code or merges.
import {validateCandidateIdentity,verifySitemapReobservation} from "./tractorvs-publication-evidence.mjs";
import {sitemapTimestamp,renderedPages} from "./tractorvs-integrated-publication-pilot.mjs";
import {REPO,INDEPENDENT_CONTEXT,trustedIndependentRun} from "./tractorvs-protected-candidate-policy.mjs";
import {verifiedSitemapWake,candidateKind,statusRunId,statusTimeBoundToRun,sitemapReobservationTrigger,ownerSitemapRecoveryEvent,SITEMAP_REOBS_CONTEXT,SITEMAP_REOBS_DESCRIPTION,SITEMAP_REOBS_PATH,sitemapReobservationHasScanBudget} from "./tractorvs-sitemap-reobservation-policy.mjs";
const env=process.env,base=env.GITHUB_SHA;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const ok=(x,m)=>{if(!x)throw Error(m);};
const paths=["seo/sitemap-content-history.json","site/src/data/sitemap-lastmod.json"];
const root="https://api.github.com/repos/"+REPO;
async function api(path,method="GET",body,raw=false){
 const r=await fetch(root+path,{method,redirect:"error",signal:AbortSignal.timeout(25000),headers:{Authorization:"Bearer "+env.GH_TOKEN,Accept:raw?"application/vnd.github.raw+json":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
 ok(r.ok,"GitHub request failed");
 if(raw){const s=await r.text();ok(Buffer.byteLength(s)<=30_000_000,"Oversize evidence");return s;}
 ok(!/rel="next"/.test(r.headers.get("link")??""),"Incomplete evidence inventory");
 return r.status===204?null:r.json();
}
const mainIs=async()=>ok((await api("/git/ref/heads/main")).object?.sha===base,"Main changed");
const read=(path,ref)=>api("/contents/"+path+"?ref="+ref,"GET",undefined,true);
async function run(){
 const trigger=Number(env.PILOT_REFRESH_BROWSER_RUN),runId=Number(env.GITHUB_RUN_ID);
 ok(env.GITHUB_REPOSITORY===REPO&&env.GITHUB_REF==="refs/heads/main"&&sha(base)&&(env.GITHUB_EVENT_NAME==="workflow_run"||ownerSitemapRecoveryEvent(env))&&env.GITHUB_WORKFLOW_REF===REPO+"/"+SITEMAP_REOBS_PATH+"@refs/heads/main"&&env.CUTOVER_ENABLED==="true"&&env.GH_TOKEN&&Number.isSafeInteger(trigger)&&trigger>0&&Number.isSafeInteger(runId)&&runId>0,"Untrusted re-observation context");
 await mainIs();
 const [current,browser]=await Promise.all([api("/actions/runs/"+runId),api("/actions/runs/"+trigger)]);
 ok(current.id===runId&&current.event===env.GITHUB_EVENT_NAME&&browser.id===trigger&&sitemapReobservationTrigger(current,base,{completed:false})===trigger&&sha(browser.head_sha),"Untrusted re-observation run");
 const associated=Array.isArray(browser.pull_requests)&&browser.pull_requests.length===0?await api("/commits/"+browser.head_sha+"/pulls?per_page=100"):undefined;
 const selection=verifiedSitemapWake(browser,base,associated);
 ok(selection,"Unverified browser association");
 const {number,head}=selection,get=()=>api("/pulls/"+number);
 const exact=async()=>{await mainIs();const p=await get();ok(candidateKind(p)==="sitemap"&&p.number===number&&p.head.sha===head&&p.head.ref===browser.head_branch&&p.base.sha===base,"Candidate changed");return p;};
 const pr=await exact();
 const [commit,changedFiles,files]=await Promise.all([api("/git/commits/"+head),api("/pulls/"+number+"/files?per_page=100"),Promise.all(paths.map(async path=>({path,content:await read(path,head)})))]);
 validateCandidateIdentity({pr,commit,changedFiles,files,main:base,kind:"sitemap"});
 const status=async(state,description,beforeWrite=()=>{})=>{await exact();beforeWrite();await api("/statuses/"+head,"POST",{state,context:SITEMAP_REOBS_CONTEXT,description,target_url:"https://github.com/"+REPO+"/actions/runs/"+runId});};
 try{
  const statuses=await api("/commits/"+head+"/statuses?per_page=100");
  ok(Array.isArray(statuses)&&statuses.length<100,"Incomplete status inventory");
  const first=statuses.find(s=>s.context===INDEPENDENT_CONTEXT);
  const originalRunId=statusRunId(first);
  ok(first?.state==="success"&&originalRunId,"Missing initial independently verified transition");
  const original=await api("/actions/runs/"+originalRunId);
  ok(trustedIndependentRun(first,[original],{number,head,base})&&statusTimeBoundToRun(first,original),"Untrusted initial proof");
  const previous=JSON.parse(await read(paths[0],base)),history=JSON.parse(files[0].content),lastmod=JSON.parse(files[1].content);
  const generatedAt=sitemapTimestamp(previous,history,new Date(pr.created_at)),initialAt=first.updated_at??first.created_at;
  verifySitemapReobservation({previous,history,lastmod,renderedPages:renderedPages(),generatedAt,initialAt,observationStartedAt:current.run_started_at});
  await status("success",SITEMAP_REOBS_DESCRIPTION,()=>ok(sitemapReobservationHasScanBudget({sourceAt:generatedAt,initialAt,observationStartedAt:current.run_started_at,now:Date.now()}),"Sitemap re-observation lacks required release scan reserve"));
  console.log("Current exact sitemap transition independently re-observed; no merge authorized.");
 }catch(error){
  await status("failure","Independent sitemap re-observation failed; no publication");
  throw error;
 }
}
try{await run();}catch{console.error("Sitemap re-observation failed closed; no release authorized.");process.exitCode=1;}
