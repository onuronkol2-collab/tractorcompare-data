// Pure fail-closed policy for the protected candidate release path.
import {SITEMAP_REOBS_CONTEXT,trustedSitemapReobservationRun,sitemapReobservationWindow,statusRunId,statusTimeBoundToRun} from "./tractorvs-sitemap-reobservation-policy.mjs";
export const REPO="onuronkol2-collab/tractorcompare-data";
export const INDEPENDENT_CONTEXT="TractorVS / independent publication evidence";
export const OLD_CONTEXT="TractorVS / verified release readiness";
const actions=15368,cf=85455,security=57789;
const wf=n=>".github/workflows/"+n+".yml";
const A=(name,path,event="pull_request")=>({name,appId:actions,path,event});
const common=[
 A("Verify AGENTS and agent instructions",wf("golden-rule-integrity")),
 A("build",wf("site-build")),
 A("verify_production",wf("tractorvs-production-release-check")),
 A("browser-smoke",wf("playwright-accessibility")),
 ...["chromium, chromium, 1/1, chromium","firefox, firefox, 1/1, firefox","webkit, webkit, 1/2, webkit-shard-1","webkit, webkit, 2/2, webkit-shard-2","mobile-chromium, chromium, 1/1, mobile-chromium"].map(n=>A("browser-projects ("+n+")",wf("playwright-accessibility"))),
 A("tests",wf("tractorvs-sitemap-history")),
 A("preview_reconcile",wf("tractorvs-sitemap-history")),
 ...["actions","python","javascript-typescript"].map(n=>A("Analyze ("+n+")","dynamic/github-code-scanning/codeql","dynamic")),
 {name:"CodeQL",appId:security},{name:"Workers Builds: tractorvs-site",appId:cf}
];
export function requiredCandidateChecks(kind){
 if(!["catalog","forum","sitemap","forum-recovery"].includes(kind))throw Error("Invalid candidate category");
 return [...common,...(kind==="catalog"?[A("tests",wf("tractorvs-publication-autosync"))]:["forum","forum-recovery"].includes(kind)?[A("validate",wf("tractorvs-forum-publication-autosync"))]:[])];
}
const assert=(x,msg)=>{if(!x)throw Error(msg);};
// Owner-visible API verified zero bypass actors and no owner bypass for this revision.
// GitHub hides bypass_actors from tokens without ruleset-write permission.
// https://docs.github.com/en/rest/repos/rules#get-a-repository-ruleset
const VERIFIED_RULE_REVISION=Date.parse("2026-11-27T19:56:36.616+03:00");
const VERIFIED_RULE_NODE="RRS_lACqUmVwb3NpdG9yec5W49omzgGvBGg";
export function assertProtectedReleaseRule(rule){
 assert(rule?.id===28247144&&rule.target==="branch"&&rule.source===REPO&&rule.enforcement==="active","Secure release ruleset is not active");
 const visible=Object.hasOwn(rule,"bypass_actors");
 const empty=Array.isArray(rule.bypass_actors)&&rule.bypass_actors.length===0;
 const pinned=rule.node_id===VERIFIED_RULE_NODE&&Date.parse(rule.updated_at)===VERIFIED_RULE_REVISION;
 assert((visible?empty:pinned)&&(!Object.hasOwn(rule,"current_user_can_bypass")||rule.current_user_can_bypass==="never"),"Ruleset bypass evidence missing, changed or unsafe; obtain fresh owner-visible attestation");
 assert(rule.conditions?.ref_name?.exclude?.length===0&&rule.conditions?.ref_name?.include?.length===1&&rule.conditions.ref_name.include[0]==="~DEFAULT_BRANCH","Unexpected branch targeting");
 const rules=rule.rules??[],status=rules.find(x=>x.type==="required_status_checks")?.parameters;
 assert(["deletion","non_fast_forward","pull_request"].every(k=>rules.some(r=>r.type===k))&&status?.strict_required_status_checks_policy===true&&status.do_not_enforce_on_create===false&&status.required_status_checks?.some(x=>x.context==="Verify AGENTS and agent instructions"&&x.integration_id===actions),"Required protection missing");
 return true;
}
const shaOk=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
export function actionRunId(c){
 const m=typeof c?.details_url==="string"&&c.details_url.match(/^https:\/\/github\.com\/onuronkol2-collab\/tractorcompare-data\/actions\/runs\/([1-9][0-9]*)\/job\/([1-9][0-9]*)$/);
 return m&&Number(m[2])===c.id&&Number.isSafeInteger(Number(m[1]))?Number(m[1]):null;
}
function runFor(c,runs){return runs.find(r=>r.id===actionRunId(c));}
function verifiedRun(c,runs,sha,path,event){
 const r=runFor(c,runs);return Boolean(r&&r.path===path&&r.event===event&&r.repository?.full_name===REPO&&r.head_repository?.full_name===REPO&&r.head_sha===sha);
}
const skips=[
 A("build_and_reconcile",wf("tractorvs-sitemap-history")),
 A("protected_candidate",wf("tractorvs-sitemap-history")),
 A("sync_public_only",wf("tractorvs-publication-autosync")),
 A("protected_candidate",wf("tractorvs-publication-autosync")),
 A("sync",wf("tractorvs-forum-publication-autosync")),
 A("protected_candidate",wf("tractorvs-forum-publication-autosync"))
];
export function trustedStatusRun(s,runs,base,path){
 if(s?.creator?.login!=="github-actions[bot]")return false;
 const m=typeof s.target_url==="string"&&s.target_url.match(/^https:\/\/github\.com\/onuronkol2-collab\/tractorcompare-data\/actions\/runs\/([1-9][0-9]*)$/);
 if(!m)return false;
 return runs.some(r=>r.id===Number(m[1])&&r.path===path&&r.repository?.full_name===REPO&&r.head_sha===base&&["pull_request_target","workflow_dispatch","workflow_run","check_run"].includes(r.event)&&r.status==="completed"&&r.conclusion==="success");
}
// GitHub pull_request_target run metadata reports the PR head SHA, even
// though the trusted workflow checks out GITHUB_SHA (the base). Require the
// API's exact same-repository PR association; never accept a head-only match.
export function trustedIndependentRun(status,runs,{number,head,base}){
 if(!shaOk(head)||!shaOk(base)||!Number.isSafeInteger(number)||number<1||status?.creator?.login!=="github-actions[bot]")return false;
 const m=typeof status.target_url==="string"&&status.target_url.match(/^https:\/\/github\.com\/onuronkol2-collab\/tractorcompare-data\/actions\/runs\/([1-9][0-9]*)$/);
 if(!m)return false;
 const run=runs.find(r=>r.id===Number(m[1]));
 if(!run||run.path!==wf("tractorvs-publication-independent-evidence")||run.repository?.full_name!==REPO||run.status!=="completed"||run.conclusion!=="success")return false;
 if(run.event==="workflow_dispatch")return run.head_sha===base&&run.head_repository?.full_name===REPO;
 if(run.event!=="pull_request_target"||run.head_sha!==head||run.head_repository?.full_name!==REPO||!Array.isArray(run.pull_requests))return false;
 const repoApi="https://api.github.com/repos/"+REPO;
 const matches=run.pull_requests.filter(p=>p.number===number&&p.url===repoApi+"/pulls/"+number&&p.head?.sha===head&&p.base?.sha===base&&p.base?.ref==="main"&&p.head?.repo?.url===repoApi&&p.base?.repo?.url===repoApi);
 return matches.length===1;
}
export function evaluateCandidateChecks({number,kind,sha,base,checks,statuses,runs,now=Date.now(),sourceAt,associatedPRs}){
 if(!shaOk(sha)||!shaOk(base)||!Array.isArray(checks)||!Array.isArray(statuses)||!Array.isArray(runs)||checks.some(c=>c.head_sha!==sha))return {state:"failure",reason:"Invalid exact-head evidence"};
 const req=requiredCandidateChecks(kind);
 const matches=(c,r)=>c.name===r.name&&c.app?.id===r.appId&&(!r.path||verifiedRun(c,runs,sha,r.path,r.event));
 for(const r of req){
  const found=checks.filter(c=>matches(c,r));
  if(found.length!==1)return {state:found.length?"failure":"pending",reason:"Missing or ambiguous "+r.name};
  if(found[0].status!=="completed")return {state:"pending",reason:"Running "+r.name};
  if(found[0].conclusion!=="success")return {state:"failure",reason:"Required check not successful: "+r.name};
 }
 for(const c of checks){
  if(c.status!=="completed")return {state:"pending",reason:"Other check running"};
  if(c.conclusion==="success")continue;
  if(c.conclusion==="skipped"&&skips.some(r=>matches(c,r)))continue;
  return {state:"failure",reason:"Unexpected non-success check: "+c.name};
 }
 const latest=[...new Map(statuses.slice().reverse().map(s=>[s.context,s])).values()];
 for(const s of latest){
  if(s.context===OLD_CONTEXT&&s.state==="failure"&&s.description==="Outside initial automated UI scope; separate release review required"&&trustedStatusRun(s,runs,base,wf("tractorvs-release-readiness")))continue;
  if(s.state!=="success")return {state:s.state==="pending"?"pending":"failure",reason:"Non-success commit status"};
 }
 const evidence=latest.find(s=>s.context===INDEPENDENT_CONTEXT);
 if(!evidence||!trustedIndependentRun(evidence,runs,{number,head:sha,base}))return {state:"pending",reason:"Independent trusted evidence missing"};
 if(kind==="sitemap"){
  const initialRun=runs.find(r=>r.id===statusRunId(evidence));
  if(!statusTimeBoundToRun(evidence,initialRun))return {state:"failure",reason:"Initial sitemap proof timestamp untrusted"};
  const proof=latest.find(s=>s.context===SITEMAP_REOBS_CONTEXT);
  if(!proof)return {state:"pending",reason:"Fresh post-browser sitemap re-observation missing"};
  const run=trustedSitemapReobservationRun(proof,runs,{number,head:sha,base,associatedPRs});
  if(!run)return {state:"failure",reason:"Untrusted sitemap re-observation"};
  const freshUntil=sitemapReobservationWindow({sourceAt,initialAt:evidence.updated_at??evidence.created_at,observationStartedAt:run.run_started_at,proofAt:proof.updated_at??proof.created_at,now});
  if(freshUntil===null)return {state:"failure",reason:"Sitemap re-observation expired or invalid"};
  return {state:"success",reason:"Exact checks and fresh independent sitemap re-observation verified; no merge authorization implied",freshUntil,reobservationRunId:run.id};
 }
 const at=Date.parse(evidence.updated_at??evidence.created_at);
 if(!Number.isFinite(at)||at>now+1000||now-at>20*60*1000)return {state:"failure",reason:"Independent evidence expired"};
 return {state:"success",reason:"Exact category checks and independent evidence verified; no merge authorization implied"};
}
