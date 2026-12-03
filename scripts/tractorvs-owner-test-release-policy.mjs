import {REPO,requiredCandidateChecks,actionRunId,OLD_CONTEXT,trustedStatusRun} from "./tractorvs-protected-candidate-policy.mjs";
import {browserRequiredNames} from "./tractorvs-browser-checks.mjs";
export const OWNER="onuronkol2-collab",OWNER_ID=356616554;
export const WORKFLOW=".github/workflows/tractorvs-owner-test-release.yml";
// A complete-looking but still blocked inventory must not monopolize the
// shared protected-release queue. This is never merge authorization.
export const OWNER_BLOCKED_COMPLETE="blocked-complete";
const COMPLETE_BLOCK_OBSERVATIONS=3;
const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const wf=n=>".github/workflows/"+n+".yml";
export function authorization(event,env,now=Date.now()){
 if(env.GITHUB_REPOSITORY!==REPO||env.GITHUB_REF!=="refs/heads/main"||env.GITHUB_WORKFLOW_REF!==REPO+"/"+WORKFLOW+"@refs/heads/main"||env.GITHUB_ACTOR!==OWNER||env.GITHUB_TRIGGERING_ACTOR!==OWNER||env.GITHUB_ACTOR_ID!==String(OWNER_ID)||event.sender?.id!==OWNER_ID||event.sender?.login!==OWNER)return null;
 let number,head,base,commentId=null;
 if(env.GITHUB_EVENT_NAME==="issue_comment"){
  const c=event.comment,match=typeof c?.body==="string"&&c.body.match(/^TRACTORVS TEST RELEASE ([a-f0-9]{40}) ([a-f0-9]{40})$/);
  if(event.action!=="created"||!event.issue?.pull_request||c?.user?.id!==OWNER_ID||c?.user?.login!==OWNER||c?.author_association!=="OWNER"||!match||!Number.isSafeInteger(c.id)||c.id<1||c.updated_at!==c.created_at)return null;
  const at=Date.parse(c.created_at);if(!Number.isFinite(at)||at>now+1000||now-at>2*60*60*1000)return null;
  number=event.issue.number;head=match[1];base=match[2];commentId=c.id;
 }else if(env.GITHUB_EVENT_NAME==="workflow_dispatch"){
  number=Number(event.inputs?.pr_number);head=event.inputs?.head_sha;base=event.inputs?.base_sha;
 }else return null;
 if(!Number.isSafeInteger(number)||number<1||!sha(head)||!sha(base)||head===base||env.GITHUB_SHA!==base)return null;
 return {number,head,base,commentId};
}
// Diagnostic codes are fixed labels; never print API tokens, comments or PR text.
export function ownerPRIdentityFailures(pr,selection,files){
 const failures=[];
 const require=(ok,code)=>{if(!ok)failures.push(code);};
 require(pr?.number===selection.number,"number");
 require(pr?.state==="open"&&!pr?.draft,"open-nondraft");
 require(pr?.user?.id===OWNER_ID&&pr?.user?.login===OWNER,"owner");
 require(pr?.head?.repo?.full_name===REPO&&pr?.base?.repo?.full_name===REPO&&pr?.base?.ref==="main","repository-ref");
 require(pr?.head?.sha===selection.head&&pr?.base?.sha===selection.base,"exact-sha");
 require(!pr?.requested_reviewers?.length&&!pr?.requested_teams?.length,"requested-review");
 require(!/^(qa|research|dependabot)\//i.test(pr?.head?.ref??"")&&!/\b(QA only|research only|draft|TEST only)\b/i.test(pr?.title??""),"scope");
 require(Array.isArray(files)&&files.length===pr?.changed_files&&files.length>0&&files.length<=300,"file-inventory");
 return failures;
}
function matchesOwnerPRIdentity(pr,selection,files){
 return ownerPRIdentityFailures(pr,selection,files).length===0;
}
export function ownerPRReadinessDiagnostic(pr,selection,files){
 const identity=ownerPRIdentityFailures(pr,selection,files);
 const allowed=["clean","unstable","has_hooks","unknown","blocked","dirty","behind","draft"];
 return {identity,mergeable:typeof pr?.mergeable==="boolean"?pr.mergeable:null,mergeableState:allowed.includes(pr?.mergeable_state)?pr.mergeable_state:"other",reportedFiles:Number.isSafeInteger(pr?.changed_files)?pr.changed_files:null,observedFiles:Array.isArray(files)?files.length:null};
}
export function matchesAuthorizedPR(pr,selection,files){
 return matchesOwnerPRIdentity(pr,selection,files)&&pr.mergeable===true&&["clean","unstable","has_hooks"].includes(pr.mergeable_state);
}
// Only the read-only scan may wait for GitHub's transient mergeability
// calculation or checks. Exact identity and all final merge gates stay strict.
export function ownerPRReadiness(pr,selection,files,checks){
 if(!matchesOwnerPRIdentity(pr,selection,files))return "invalid";
 if(matchesAuthorizedPR(pr,selection,files))return "verified";
 if(pr.mergeable===false)return "invalid";
 if(pr.mergeable===null&&(pr.mergeable_state==="unknown"||pr.mergeable_state==null))return "pending";
 if(pr.mergeable===true&&pr.mergeable_state==="blocked"){
  if(pendingOwnerChecks(checks))return "pending";
  // GitHub may report blocked even with a complete green check inventory
  // (#922 scans 47136576657 and 47140949931). This is not approval, nor
  // proof that a protection is transient. Retry only the bounded read-only
  // observation; if the block persists, expire without merging.
  // Reject malformed/stale/mixed inventory. Final mergeability, review,
  // source provenance, ruleset and production checks are unchanged.
  const missing=missingOwnerChecks({selection,checks,files});
  if(missing!==null)return missing.length===0?OWNER_BLOCKED_COMPLETE:"pending";
 }
 return "invalid";
}

const origin=(c,r,runs,head)=>c.name===r.name&&c.app?.id===r.appId&&(!r.path||runs.some(x=>x.id===actionRunId(c)&&x.path===r.path&&x.event===r.event&&x.repository?.full_name===REPO&&x.head_repository?.full_name===REPO&&x.head_sha===head&&x.status==="completed"&&x.conclusion==="success"));
// A PR may omit only a known production writer/manual status job. Its exact
// same-run read-only prerequisite must have succeeded; no general skip exemption.
const conditionalJobs=new Map([
 [wf("tractorvs-sitemap-history"),{names:["build_and_reconcile","protected_candidate"],prerequisite:"tests"}],
 [wf("tractorvs-publication-autosync"),{names:["sync_public_only","protected_candidate"],prerequisite:"tests"}],
 [wf("tractorvs-forum-publication-autosync"),{names:["sync","protected_candidate"],prerequisite:"validate"}],
 [wf("tractorvs-forum-translation"),{names:["status"],prerequisite:"check"}],
 [wf("tractor-research-batch"),{names:["process"],prerequisite:"test"}],
 [wf("tractorvs-tym-three-production-sha"),{names:["public_production_sha"],prerequisite:"offline_source_and_sha_regression"}],
 [wf("tractorvs-forum-live-visibility-watchdog"),{names:["live","protected_recovery"],prerequisite:"tests"}],
 [wf("tractorvs-search-discovery"),{names:["live_discovery"],prerequisite:"regression"}],
 [wf("tractorvs-free-oem-collector"),{names:["collect"],prerequisite:"test"}],
 [wf("tractorvs-local-m2m100"),{names:["synthetic"],prerequisites:["offline","dependency-smoke"]}]
]);
// A conditional writer is never accepted by its name alone. Both evaluators
// share this exact same-repository, same-head, same-run prerequisite check.
export function conditionalSkipEvidence(c,runs,head,checks){
 if(c.app?.id!==15368||c.head_sha!==head||c.status!=="completed"||c.conclusion!=="skipped")return "invalid";
 const run=runs.find(r=>r.id===actionRunId(c));
 if(!run||run.event!=="pull_request"||run.repository?.full_name!==REPO||run.head_repository?.full_name!==REPO||run.head_sha!==head)return "invalid";
 const rule=conditionalJobs.get(run.path);
 if(!rule?.names.includes(c.name))return "invalid";
 for(const name of rule.prerequisites??[rule.prerequisite]){
  const prerequisite=checks.filter(x=>x.name===name&&x.app?.id===15368&&x.head_sha===head&&actionRunId(x)===run.id);
  if(prerequisite.length!==1||prerequisite[0].status!=="completed"||prerequisite[0].conclusion!=="success")return "invalid";
 }
 if(run.status==="completed")return run.conclusion==="success"?"verified":"invalid";
 return ["queued","in_progress","waiting","pending","requested"].includes(run.status)&&run.conclusion==null?"pending":"invalid";
}
export function allowedSkip(c,runs,head,checks){
 return conditionalSkipEvidence(c,runs,head,checks)==="verified";
}
function ownerRequirements(files,checks){
 const names=browserRequiredNames(checks);
 if(!names)return null;
 const req=requiredCandidateChecks("sitemap").filter(r=>!r.name.startsWith("browser-projects ("));
 req.push(...names.map(name=>({name,appId:15368,path:wf("playwright-accessibility"),event:"pull_request"})));
 if(files.some(f=>/^(supabase\/|\.github\/workflows\/site-health-safety\.yml$)/.test(f.filename)))for(const name of ["isolated-rls (baseline)","isolated-rls (candidate)","isolated-rls (rollback)","dependency-audit","forum-clock"])req.push({name,appId:15368,path:wf("site-health-safety"),event:"pull_request"});
 const changed=files.map(f=>f.filename);
 const candidateInputs=changed.some(p=>["scripts/tractorvs-publication-candidate.mjs","site/tests/publication-candidate.test.mjs"].includes(p));
 if(candidateInputs||changed.some(p=>[".github/workflows/tractorvs-publication-autosync.yml","scripts/tractor-publication-autosync.mjs","scripts/tractor-publication-autosync.test.mjs","site/src/data/public-catalog-sync.json"].includes(p)))req.push({name:"tests",appId:15368,path:wf("tractorvs-publication-autosync"),event:"pull_request"});
 if(candidateInputs||changed.some(p=>[".github/workflows/tractorvs-forum-publication-autosync.yml","scripts/tractor-forum-publication-autosync.mjs","scripts/tractor-forum-publication-autosync.test.mjs","site/src/data/public-forum-sync.json"].includes(p)))req.push({name:"validate",appId:15368,path:wf("tractorvs-forum-publication-autosync"),event:"pull_request"});
 if(changed.some(p=>p==="AGENTS.md"||p===".github/workflows/tractorvs-forum-translation.yml"||/^scripts\/tractor-forum-(?:manual-translation-qa|translate-dispatch|cloudflare-smoke|cloudflare-batch)/.test(p)||p.startsWith("supabase/functions/tractor-forum-translate/")))req.push({name:"check",appId:15368,path:wf("tractorvs-forum-translation"),event:"pull_request"});
 if(files.some(f=>/^site\/src\//.test(f.filename)))req.push({name:"production-research-browser",appId:15368,path:wf("tractorvs-nonforum-research-qa"),event:"pull_request"});
 return req;
}
// Diagnostic lower bound only: name/provider counts identify absent check runs,
// never certify workflow origin, test success, or release eligibility. The
// same canonical requirements are used by the strict final evaluator below.
export function missingOwnerChecks({selection,checks,files=[]}){
 const {head,base}=selection??{};
 if(!sha(head)||!sha(base)||!Array.isArray(files)||!Array.isArray(checks)||checks.some(c=>c?.head_sha!==head||typeof c.name!=="string"||!Number.isSafeInteger(c.app?.id)))return null;
 const req=ownerRequirements(files,checks);
 if(!req)return null;
 const key=r=>JSON.stringify([r.name,r.appId]);
 const required=new Map(),observed=new Map();
 for(const r of req){const k=key(r),old=required.get(k);required.set(k,{name:r.name,appId:r.appId,required:(old?.required??0)+1});}
 for(const c of checks){const k=key({name:c.name,appId:c.app.id});observed.set(k,(observed.get(k)??0)+1);}
 return [...required.entries()].flatMap(([k,r])=>{const count=observed.get(k)??0;return count<r.required?[{...r,observed:count}]:[];});
}
export function assessOwnerEvidence({selection,checks,statuses,runs,files=[]}){
 const {head,base}=selection;
 if(!sha(head)||!sha(base)||!Array.isArray(checks)||!Array.isArray(statuses)||!Array.isArray(runs)||!browserRequiredNames(checks)||checks.some(c=>c.head_sha!==head))return false;
 const req=ownerRequirements(files,checks);
 for(const r of req){const found=checks.filter(c=>origin(c,r,runs,head));if(found.length!==1||found[0].status!=="completed"||found[0].conclusion!=="success")return false;}
 for(const c of checks)if(c.status!=="completed"||!(c.conclusion==="success"||c.conclusion==="skipped"&&allowedSkip(c,runs,head,checks)))return false;
 const latest=[...new Map(statuses.slice().reverse().map(s=>[s.context,s])).values()];
 for(const s of latest){
  // Only authenticated scope classification, not a technical failure.
  if(s.context===OLD_CONTEXT&&s.state==="failure"&&s.description==="Outside initial automated UI scope; separate release review required"&&trustedStatusRun(s,runs,base,wf("tractorvs-release-readiness")))continue;
  if(s.state!=="success")return false;
 }
 return true;
}

// Read-only preauthorization wait. Only null means evidence is not ready;
// false is a closed/no-op PR; thrown identity, review or terminal errors stop.
export function pendingOwnerChecks(checks){
 if(!Array.isArray(checks))throw Error("Invalid owner check inventory");
 const terminal=new Set(["failure","cancelled","timed_out","action_required","stale","startup_failure"]);
 if(checks.some(c=>c.status==="completed"&&terminal.has(c.conclusion)))throw Error("Terminal technical check did not pass; new TEST evidence required");
 return checks.length===0||checks.some(c=>c.status!=="completed");
}
export async function waitForOwnerEvidence(verify,{attempts=40,pause=ms=>new Promise(r=>setTimeout(r,ms)),report=()=>{}}={}){
 if(!Number.isSafeInteger(attempts)||attempts<1||attempts>40)throw Error("Invalid owner evidence attempts");
 let completeBlocked=0;
 for(let i=0;i<attempts;i++){
  const result=await verify();
  if(result===true||result===false)return result;
  if(result===OWNER_BLOCKED_COMPLETE){
   completeBlocked++;
   report("OWNER_TEST_BLOCKED: complete check inventory, GitHub protection remains blocked");
   if(completeBlocked>=COMPLETE_BLOCK_OBSERVATIONS)throw Error("OWNER_TEST_BLOCKED: complete inventory remains blocked after bounded observations; no merge performed");
  }else{
   if(result!==null)throw Error("Invalid owner evidence result");
   if(i===0||i%4===3)report("OWNER_TEST_PENDING: exact technical evidence incomplete");
  }
  if(i+1<attempts)await pause(30000);
 }
 throw Error("OWNER_TEST_PENDING: bounded wait expired; no merge performed");
}
