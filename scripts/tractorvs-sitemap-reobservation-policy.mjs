// Pure exact-candidate and fresh sitemap observation policy. No I/O or writes.
import {REPO,SITEMAP_HISTORY_MAX_MS} from "./tractorvs-publication-candidate.mjs";
export {SITEMAP_HISTORY_MAX_MS} from "./tractorvs-publication-candidate.mjs";
const bot="tractorvs-secure-publisher[bot]";
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
export const SITEMAP_REOBS_CONTEXT="TractorVS / sitemap re-observation";
export const SITEMAP_REOBS_DESCRIPTION="Exact sitemap re-observed on current main after browser QA";
export const SITEMAP_REOBS_PATH=".github/workflows/tractorvs-sitemap-reobservation.yml";
export const SITEMAP_EVIDENCE_TTL_MS=20*60_000;
// Shared by proof emission and the protected executor; never extend evidence TTL.
export const RELEASE_SCAN_RESERVE_MS=4*60_000;
// Explicit recovery of a missed post-browser event, never a merge grant.
const OWNER_LOGIN="onuronkol2-collab",OWNER_ID=356616554;
const isOwner=actor=>actor?.id===OWNER_ID&&actor?.login===OWNER_LOGIN;
export function ownerSitemapRecoveryEvent(env){
 return env.GITHUB_EVENT_NAME==="workflow_dispatch"&&env.GITHUB_ACTOR===OWNER_LOGIN&&env.GITHUB_ACTOR_ID===String(OWNER_ID)&&env.GITHUB_TRIGGERING_ACTOR===OWNER_LOGIN;
}

export function candidateKind(pr){
 if(pr?.state!=="open"||pr.draft||pr.user?.login!==bot||pr.base?.ref!=="main"||pr.head?.repo?.full_name!==REPO||pr.base?.repo?.full_name!==REPO||!sha(pr.head.sha))return null;
 const m=pr.head.ref?.match(/^ops\/publication-candidate\/(catalog|forum|forum-recovery|sitemap)\/[a-f0-9]{12}-[a-f0-9]{16}$/);
 return m&&pr.title==="Publication candidate: "+m[1]?m[1]:null;
}
// A completed browser workflow is only a wake-up hint. Its API-proven
// association must identify exactly one current, same-repository sitemap PR.
function trustedSitemapBrowserRun(run,base){
 return sha(base)&&run?.path===".github/workflows/playwright-accessibility.yml"&&run.event==="pull_request"&&run.status==="completed"&&run.conclusion==="success"&&run.repository?.full_name===REPO&&run.head_repository?.full_name===REPO&&sha(run.head_sha)&&/^ops\/publication-candidate\/sitemap\/[a-f0-9]{12}-[a-f0-9]{16}$/.test(run.head_branch??"")&&run.head_branch.split("/").at(-1).startsWith(base.slice(0,12)+"-")&&Array.isArray(run.pull_requests);
}
export function verifiedSitemapWake(run,base,associatedPRs){
 const repoApi="https://api.github.com/repos/"+REPO;
 if(!trustedSitemapBrowserRun(run,base))return null;
 // Some authentic GitHub Actions runs have an empty pull_requests array.
 // Only then use the independently fetched commit-to-PR association.
 // Ambiguous or mismatching associations never authorize a wake-up.
 if(run.pull_requests.length===0){
  if(!Array.isArray(associatedPRs)||associatedPRs.length!==1)return null;
  const p=associatedPRs[0];
  if(!Number.isSafeInteger(p?.number)||p.number<1||p.url!==repoApi+"/pulls/"+p.number||candidateKind(p)!=="sitemap"||p.base.sha!==base||p.head.sha!==run.head_sha||p.head.ref!==run.head_branch)return null;
  return {number:p.number,head:run.head_sha,base,kind:"sitemap"};
 }
 if(run.pull_requests.length!==1)return null;
 const p=run.pull_requests[0];
 if(!Number.isSafeInteger(p?.number)||p.number<1||p.url!==repoApi+"/pulls/"+p.number||p.head?.repo?.url!==repoApi||p.base?.repo?.url!==repoApi||p.base?.ref!=="main"||p.base?.sha!==base||p.head?.sha!==run.head_sha||p.head?.ref!==run.head_branch)return null;
 return {number:p.number,head:run.head_sha,base,kind:"sitemap"};
}

export function statusRunId(s){
 const m=typeof s?.target_url==="string"&&s.target_url.match(/^https:\/\/github\.com\/onuronkol2-collab\/tractorcompare-data\/actions\/runs\/([1-9][0-9]*)$/);
 return m&&Number.isSafeInteger(Number(m[1]))?Number(m[1]):null;
}
export function sitemapReobservationTrigger(run,base,{completed=true}={}){
 if(!sha(base)||run?.path!==SITEMAP_REOBS_PATH||!(run.event==="workflow_run"||run.event==="workflow_dispatch"&&isOwner(run.actor)&&isOwner(run.triggering_actor))||run.head_sha!==base||run.head_branch!=="main"||run.repository?.full_name!==REPO||run.head_repository?.full_name!==REPO)return null;
 if(completed?(run.status!=="completed"||run.conclusion!=="success"):run.status!=="in_progress")return null;
 const m=typeof run.display_title==="string"&&run.display_title.match(/^Sitemap re-observation after browser run ([1-9][0-9]*)$/);
 return m&&Number.isSafeInteger(Number(m[1]))?Number(m[1]):null;
}
const parse=x=>typeof x==="string"?Date.parse(x):NaN;
export function statusTimeBoundToRun(status,run){
 const [start,at,end]=[run?.run_started_at,status?.updated_at??status?.created_at,run?.updated_at].map(parse);
 return [start,at,end].every(Number.isFinite)&&start<=at+1000&&at<=end+1000&&start<=end;
}
export function sitemapReobservationWindow({sourceAt,initialAt,observationStartedAt,proofAt,now}){
 const [source,initial,start,proof]=[sourceAt,initialAt,observationStartedAt,proofAt].map(parse);
 if(!Number.isFinite(now)||[source,initial,start,proof].some(t=>!Number.isFinite(t)||t>now+1000))return null;
 if(initial<source-1000||initial-source>SITEMAP_EVIDENCE_TTL_MS||start<initial-1000||proof<start-1000||proof-start>SITEMAP_EVIDENCE_TTL_MS)return null;
 const deadline=Math.min(source+SITEMAP_HISTORY_MAX_MS,start+SITEMAP_EVIDENCE_TTL_MS,proof+SITEMAP_EVIDENCE_TTL_MS);
 return deadline>=now?deadline:null;
}
// At emission time, refuse to announce a proof that already lacks the executor's scan reserve.
// Later API/queue delays can still consume that reserve; the executor must recheck independently.
export function sitemapReobservationHasScanBudget({sourceAt,initialAt,observationStartedAt,now}){
 if(!Number.isFinite(now))return false;
 const proofAt=new Date(now);
 if(!Number.isFinite(proofAt.getTime()))return false;
 const deadline=sitemapReobservationWindow({sourceAt,initialAt,observationStartedAt,proofAt:proofAt.toISOString(),now});
 return deadline!==null&&deadline-now>=RELEASE_SCAN_RESERVE_MS;
}
// Bind a separate fresh status to a completed trusted-main re-observation
// and the exact successful browser PR run that triggered it.
export function trustedSitemapReobservationRun(status,runs,{number,head,base,associatedPRs}){
 if(status?.context!==SITEMAP_REOBS_CONTEXT||status.state!=="success"||status.description!==SITEMAP_REOBS_DESCRIPTION||status.creator?.login!=="github-actions[bot]")return null;
 const run=runs.find(r=>r.id===statusRunId(status)),trigger=sitemapReobservationTrigger(run,base);
 if(!trigger||!statusTimeBoundToRun(status,run))return null;
 const browser=runs.find(r=>r.id===trigger),selection=verifiedSitemapWake(browser,base,associatedPRs);
 if(selection?.number!==number||selection.head!==head)return null;
 const [browserEnd,start]=[browser.updated_at,run.run_started_at].map(parse);
 if(!Number.isFinite(browserEnd)||!Number.isFinite(start)||start<browserEnd-1000)return null;
 return run;
}
