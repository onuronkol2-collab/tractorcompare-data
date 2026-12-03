import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {candidateKind,assertExecutionEnabled,mergeExact,releaseFreshUntil,hasReleaseBudget,SCAN_RESERVE_MS,WRITE_RESERVE_MS,safeReleaseErrorCode,verifiedSitemapWake} from "../../scripts/tractorvs-protected-release-executor.mjs";
import {validateEnvironment} from "../../scripts/tractorvs-integrated-publication-pilot.mjs";
import {assessRecovery,verifyRecovery,recoveryRecord,confirmedDeliveryDrift} from "../../scripts/tractorvs-forum-recovery-evidence.mjs";
const repo="onuronkol2-collab/tractorcompare-data",base="a".repeat(40),head="b".repeat(40),merged="c".repeat(40);
const env={GITHUB_REPOSITORY:repo,GITHUB_REF:"refs/heads/main",GITHUB_SHA:base,GITHUB_EVENT_NAME:"schedule",CUTOVER_ENABLED:"true",EXECUTE_RELEASE:"true"};
const pr={state:"open",draft:false,user:{login:"tractorvs-secure-publisher[bot]"},title:"Publication candidate: catalog",head:{sha:head,ref:"ops/publication-candidate/catalog/"+"a".repeat(12)+"-"+"b".repeat(16),repo:{full_name:repo}},base:{ref:"main",sha:base,repo:{full_name:repo}},mergeable:true};
const selection={number:42,head,base,kind:"catalog"};
const rule={id:28247144,target:"branch",source:repo,enforcement:"active",bypass_actors:[],conditions:{ref_name:{include:["~DEFAULT_BRANCH"],exclude:[]}},rules:[{type:"deletion"},{type:"non_fast_forward"},{type:"pull_request"},{type:"required_status_checks",parameters:{strict_required_status_checks_policy:true,do_not_enforce_on_create:false,required_status_checks:[{context:"Verify AGENTS and agent instructions",integration_id:15368}]}}]};
test("executor only accepts exact App candidate and explicitly enabled trusted main",()=>{
 assert.equal(candidateKind(pr),"catalog");assertExecutionEnabled(env);
 for(const p of [{...pr,draft:true},{...pr,user:{login:"owner"}},{...pr,title:"other"},{...pr,head:{...pr.head,ref:"ops/other"}}])assert.equal(candidateKind(p),null);
 for(const e of [{CUTOVER_ENABLED:"false"},{EXECUTE_RELEASE:"false"},{GITHUB_REF:"refs/heads/feature"},{GITHUB_EVENT_NAME:"pull_request"}])assert.throws(()=>assertExecutionEnabled({...env,...e}));
});
function mock({disabled=false,moved=false,stale=false,headMoved=false,mergeFailed=false,sourceFailed=false,barrierPending=false,expiryDuringBarrier=false}={}){
 const writes=[];let read=0,checks=0;const fixedNow=Date.parse("2026-11-29T16:30:00Z");let clockNow=fixedNow;
 const api=async(path,method="GET",body)=>{
  if(path==="/rulesets/28247144")return {data:disabled?{...rule,enforcement:"disabled"}:rule};
  if(path==="/git/ref/heads/main")return {data:{object:{sha:moved&&++read===2?merged:base}}};
  if(path==="/pulls/42/merge"){writes.push({method,body});return {data:{merged:!mergeFailed,sha:merged}};}
  if(path==="/pulls/42")return {data:writes.length?{...pr,merged:true,merge_commit_sha:merged}:headMoved?{...pr,head:{...pr.head,sha:merged}}:pr};
  throw Error("unexpected path");
 };
 const check=async()=>({state:stale&&++checks===2?"pending":"ready",...selection,freshUntil:fixedNow+120_000});
 const recheckSource=async()=>{if(sourceFailed)throw Error("source changed");};
 const productionBarrier=async()=>{if(barrierPending)throw Error("PRODUCTION_QA_PENDING");if(expiryDuringBarrier)clockNow=fixedNow+120_001;};
 return {api,writeApi:api,check,recheckSource,productionBarrier,writes,now:fixedNow,clock:()=>clockNow};
}
test("merge performs only exact-head squash after repeated checks and protected base",async()=>{
 const m=mock();const r=await mergeExact({...m,selection});assert.equal(r.mergedSha,merged);
 assert.equal(m.writes.length,1);assert.equal(m.writes[0].method,"PUT");assert.equal(m.writes[0].body.sha,head);assert.equal(m.writes[0].body.merge_method,"squash");
 for(const o of [{disabled:true},{moved:true},{stale:true},{headMoved:true},{sourceFailed:true},{barrierPending:true},{expiryDuringBarrier:true}]){
  const x=mock(o);await assert.rejects(mergeExact({...x,selection}));assert.equal(x.writes.length,0);
 }
 const f=mock({mergeFailed:true});await assert.rejects(mergeExact({...f,selection}));assert.equal(f.writes.length,1);
});
test("sitemap queue race retains 20-minute limit and reserves safe merge time",()=>{
 const at="2026-11-29T16:11:38.105Z",proof="2026-11-29T16:17:31.309Z";
 const scan=Date.parse("2026-11-29T16:30:32.210Z");
 const until=Date.parse(at)+20*60_000;
 assert.equal(releaseFreshUntil(at,proof,scan),until);
 assert.equal(hasReleaseBudget({freshUntil:until},scan,SCAN_RESERVE_MS),false);
 assert.equal(releaseFreshUntil(at,proof,Date.parse("2026-11-29T16:33:44.702Z")),null);
 assert.equal(releaseFreshUntil(proof,at,scan),until);
 assert.equal(releaseFreshUntil(at,"invalid",scan),null);
 assert.equal(releaseFreshUntil(at,new Date(scan+1001).toISOString(),scan),null);
 assert.equal(hasReleaseBudget({freshUntil:until},until-WRITE_RESERVE_MS,WRITE_RESERVE_MS),true);
 assert.equal(hasReleaseBudget({freshUntil:until},until-WRITE_RESERVE_MS+1,WRITE_RESERVE_MS),false);
 assert.equal(hasReleaseBudget({},scan,SCAN_RESERVE_MS),false);
 assert.equal(safeReleaseErrorCode(Error("RELEASE_EVIDENCE_EXPIRED")),"RELEASE_EVIDENCE_EXPIRED");
 assert.equal(safeReleaseErrorCode(Error("unexpected potentially sensitive upstream response")),"RELEASE_GATE_OR_TRANSPORT_FAILURE");
});
const now=Date.parse("2026-11-27T16:00:00Z"),observed={fingerprint:"d".repeat(64),scope:"aaufxtcvnzgavtlintiv",source:"anon_public_forum_views",public_topics:2,indexable_topics:2,public_replies:0,public_images:0,public_rows:2},previous={...observed,generated_at:new Date(now-86400000).toISOString()};
const readPublic=async()=>observed,audit=async()=>({ok:false,errors:["Missing sitemap URL: https://tractorvs.com/forum/example/"]});
test("forum recovery requires real unchanged fingerprint and definite independent mismatch; preserves caps",async()=>{
 const input={previous,jwt:"synthetic",now,readPublic,audit};
 const proposal=await assessRecovery(input);assert.equal(proposal.delivery_recovery.count,1);assert.equal(proposal.fingerprint,previous.fingerprint);
 assert.equal(await verifyRecovery({...input,submitted:proposal}),true);
 assert.equal(await assessRecovery({...input,previous:proposal}),null);
 assert.equal(await assessRecovery({...input,readPublic:async()=>({...observed,public_rows:3})}),null);
 assert.equal(confirmedDeliveryDrift({ok:false,errors:["Live endpoint returned HTTP 403"]}),false);
 assert.equal(await assessRecovery({...input,audit:async()=>({ok:true,errors:[]})}),null);
 assert.equal(recoveryRecord({...previous,delivery_recovery:{window_start:new Date(now-4*3600000).toISOString(),last_attempt:new Date(now-3*3600000).toISOString(),count:2}},new Date(now).toISOString()),null);
 await assert.rejects(verifyRecovery({...input,submitted:{...proposal,public_topics:9}}));
 await assert.rejects(verifyRecovery({...input,submitted:proposal,now:now+21*60000}));
});
test("release credential stays in trusted merge job and watchdog recovery switches exclusively",()=>{
 const w=readFileSync(new URL("../../.github/workflows/tractorvs-protected-release-executor.yml",import.meta.url),"utf8");
 const [scan,tail]=w.split("  merge:"),[merge,live]=tail.split("  verify-live:");
 assert.doesNotMatch(scan,/APP_PRIVATE_KEY|environment: secure-publisher/);assert.match(merge,/environment: secure-publisher/);
 assert.doesNotMatch(merge,/npm ci|contents: write|pull-requests: write/);assert.doesNotMatch(live,/APP_PRIVATE_KEY/);
 const watch=readFileSync(new URL("../../.github/workflows/tractorvs-forum-live-visibility-watchdog.yml",import.meta.url),"utf8");
 assert.match(watch,/vars\.TRACTORVS_PR_ONLY_CUTOVER != 'true'/);assert.match(watch,/kind: forum-recovery/);assert.match(watch,/vars\.TRACTORVS_PR_ONLY_CUTOVER == 'true'/);
});

test("browser completion wakes only the API-associated exact current sitemap candidate",()=>{
 const branch="ops/publication-candidate/sitemap/"+base.slice(0,12)+"-"+head.slice(0,16);
 const repoApi="https://api.github.com/repos/"+repo;
 const link={url:repoApi+"/pulls/885",number:885,head:{sha:head,ref:branch,repo:{url:repoApi}},base:{sha:base,ref:"main",repo:{url:repoApi}}};
 const run={id:123,path:".github/workflows/playwright-accessibility.yml",event:"pull_request",status:"completed",conclusion:"success",repository:{full_name:repo},head_repository:{full_name:repo},head_sha:head,head_branch:branch,pull_requests:[link]};
 assert.deepEqual(verifiedSitemapWake(run,base),{number:885,head,base,kind:"sitemap"});
 // The real #886 browser run (46453079625) had pull_requests: [].
 // Its exact commit association was available independently from GitHub.
 const empty={...run,pull_requests:[]};
 const exact={...link,state:"open",draft:false,title:"Publication candidate: sitemap",user:{login:"tractorvs-secure-publisher[bot]"},head:{...link.head,repo:{full_name:repo}},base:{...link.base,repo:{full_name:repo}}};
 assert.deepEqual(verifiedSitemapWake(empty,base,[exact]),{number:885,head,base,kind:"sitemap"});
 for(const entries of [[],[exact,exact],[{...exact,state:"closed"}],[{...exact,draft:true}],[{...exact,user:{login:"other"}}],[{...exact,head:{...exact.head,sha:merged}}],[{...exact,base:{...exact.base,sha:merged}}],[{...exact,head:{...exact.head,repo:{full_name:"other/repo"}}}]])assert.equal(verifiedSitemapWake(empty,base,entries),null);
 assert.equal(verifiedSitemapWake({...empty,conclusion:"failure"},base,[exact]),null);
 assert.equal(verifiedSitemapWake({...run,pull_requests:[{...link,number:123}]},base,[exact]),null);

 for(const x of [{...run,path:"other"},{...run,event:"push"},{...run,conclusion:"failure"},{...run,head_repository:{full_name:"other/repo"}},{...run,pull_requests:[]},{...run,pull_requests:[link,link]},{...run,head_sha:merged},{...run,head_branch:"ops/other"},{...run,pull_requests:[{...link,base:{...link.base,sha:merged}}]}])assert.equal(verifiedSitemapWake(x,base),null);
 const wake={...env,GITHUB_EVENT_NAME:"workflow_run",GITHUB_WORKFLOW_REF:repo+"/.github/workflows/tractorvs-protected-release-executor.yml@refs/heads/main",RELEASE_TRIGGER_RUN:"123",RELEASE_KIND:"sitemap",PILOT_PROTECTED_EXECUTOR:"true",PILOT_AUTOMATIC:"true"};
 assertExecutionEnabled(wake);validateEnvironment(wake,"publish");
 for(const x of [{...wake,GITHUB_WORKFLOW_REF:"other"},{...wake,RELEASE_TRIGGER_RUN:"0"},{...wake,CUTOVER_ENABLED:"false"}]){
  assert.throws(()=>assertExecutionEnabled(x));assert.throws(()=>validateEnvironment(x,"publish"));
 }
 assert.throws(()=>validateEnvironment({...wake,RELEASE_KIND:"catalog"},"publish"));
 assert.throws(()=>validateEnvironment({...wake,PILOT_PROTECTED_EXECUTOR:"false"},"publish"));
 assert.throws(()=>validateEnvironment(wake,"verify"));
});

// This is a deliberately narrow, indentation-scoped contract for the checked-in
// workflow layout, not a general YAML parser. An unexpected layout fails closed.
function scopedMapping(source,indent,key,header=""){
 const prefix=" ".repeat(indent),expected=prefix+key+":"+header;
 const lines=source.split("\n");
 const matches=lines.flatMap((line,i)=>line===expected?[i]:[]);
 assert.equal(matches.length,1,"Expected one scoped YAML mapping: "+key);
 const start=matches[0]+1;
 let end=start;
 while(end<lines.length){
  const line=lines[end];
  if(line.trim()&&!line.trimStart().startsWith("#")&&line.length-line.trimStart().length<=indent)break;
  end++;
 }
 return lines.slice(start,end).join("\n");
}
function scopedLine(source,indent,field){
 assert.equal(source.split("\n").filter(line=>line===" ".repeat(indent)+field).length,1,"Missing or duplicate scoped field: "+field);
}
function validateReobservationWorkflow(r,e){
 const triggers=scopedMapping(r,0,"on");
 const run=scopedMapping(triggers,2,"workflow_run");
 scopedLine(run,4,'workflows: ["TractorVS browser smoke and accessibility baseline"]');
 scopedLine(run,4,"types: [completed]");
 scopedLine(run,4,'branches: ["ops/publication-candidate/sitemap/**"]');
 const dispatch=scopedMapping(triggers,2,"workflow_dispatch");
 const inputs=scopedMapping(dispatch,4,"inputs");
 const input=scopedMapping(inputs,6,"browser_run_id");
 scopedLine(input,8,"required: true");scopedLine(input,8,"type: string");
 scopedLine(r,0,"permissions: {}");
 const concurrency=scopedMapping(r,0,"concurrency");
 scopedLine(concurrency,2,"group: tractorvs-sitemap-reobservation");
 scopedLine(concurrency,2,"cancel-in-progress: false");
 const jobs=scopedMapping(r,0,"jobs");
 const job=scopedMapping(jobs,2,"reobserve");
 // The workflow may not acquire an extra job or another write-capable identity.
 assert.deepEqual(jobs.split("\n").filter(line=>/^  \S[^:]*:/.test(line)),["  reobserve:"]);
 const condition=scopedMapping(job,4,"if"," >-");
 assert.match(condition,/github\.ref == 'refs\/heads\/main'/);
 assert.match(condition,/github\.actor_id == '356616554'/);
 assert.match(condition,/github\.actor == 'onuronkol2-collab'/);
 assert.match(condition,/github\.triggering_actor == 'onuronkol2-collab'/);
 const permissions=scopedMapping(job,4,"permissions");
 assert.deepEqual(permissions.split("\n").filter(line=>line.trim()&&!line.trimStart().startsWith("#")).map(line=>line.trim()).sort(),
  ["actions: read","contents: read","pull-requests: read","statuses: write"]);
 const steps=scopedMapping(job,4,"steps");
 // Check every declared checkout occurrence, not a matching ref elsewhere.
 const stepBlocks=steps.split(/(?=^      - )/m).filter(s=>s.trim());
 const checkouts=stepBlocks.filter(s=>/uses:\s*['"]?actions\/checkout@/.test(s));
 assert.equal(checkouts.length,1,"Expected one trusted checkout");
 assert.match(checkouts[0],/^      - uses: actions\/checkout@[a-f0-9]{40}(?:\s+#.*)?$/m);
 const checkout=scopedMapping(checkouts[0],8,"with");
 scopedLine(checkout,10,"ref: ${{ github.sha }}");
 scopedLine(checkout,10,"persist-credentials: false");
 assert.doesNotMatch(r,/APP_PRIVATE_KEY|secure-publisher|contents:\s*write|pull-requests:\s*write|permissions:\s*write-all/);
 const executorRun=scopedMapping(scopedMapping(e,0,"on"),2,"workflow_run");
 scopedLine(executorRun,4,'workflows: ["TractorVS sitemap re-observation after browser QA"]');
 scopedLine(executorRun,4,"branches: [main]");
 const scan=scopedMapping(scopedMapping(e,0,"jobs"),2,"scan");
 assert.match(scopedMapping(scan,4,"if"," >-"),/github\.event\.workflow_run\.event == 'workflow_run'/);
}
test("post-browser observation workflow uses scoped trusted main checkout and least privilege",()=>{
 const r=readFileSync(new URL("../../.github/workflows/tractorvs-sitemap-reobservation.yml",import.meta.url),"utf8");
 const e=readFileSync(new URL("../../.github/workflows/tractorvs-protected-release-executor.yml",import.meta.url),"utf8");
 validateReobservationWorkflow(r,e);
 // Mutation regressions: matching text elsewhere must not conceal wrong scope.
 for(const bad of [
  r.replace("permissions: {}","permissions:\n  statuses: write"),
  r.replace("      statuses: write","      statuses: read"),
  r.replace('    branches: ["ops/publication-candidate/sitemap/**"]','    branches: [main]'),
  r.replace("          ref: ${{ github.sha }}","          ref: refs/heads/untrusted"),
  r.replace("          persist-credentials: false","          persist-credentials: true"),
  r.replace("      - name: Verify trusted revision","      - uses: actions/checkout@1234567890123456789012345678901234567890\n        with:\n          ref: ${{ github.sha }}\n      - name: Verify trusted revision"),
  r.replace("  cancel-in-progress: false","  cancel-in-progress: true"),
  r.replace("github.actor_id == '356616554'","github.actor_id == '1'"),
  r.replace("jobs:\n","jobs:\n  additional:\n    runs-on: ubuntu-24.04\n")
 ])assert.throws(()=>validateReobservationWorkflow(bad,e));
 assert.throws(()=>validateReobservationWorkflow(r,e.replace("    branches: [main]","    branches: [untrusted]")));
});

test("sitemap event wake remains pinned through all three merge evidence reads",async()=>{
 const sitemap={...selection,kind:"sitemap"},p={...pr,title:"Publication candidate: sitemap",head:{...pr.head,ref:"ops/publication-candidate/sitemap/"+base.slice(0,12)+"-"+head.slice(0,16)}};
 function scenario(ids){
  const m=mock();let i=0;
  const api=async(path,method="GET",body)=>path==="/pulls/42"&&!m.writes.length?{data:p}:m.api(path,method,body);
  const check=async()=>({state:"ready",...sitemap,freshUntil:m.now+120_000,reobservationRunId:ids[i++]});
  return {...m,api,writeApi:api,check,count:()=>i};
 }
 const valid=scenario([123,123,123]);
 assert.equal((await mergeExact({...valid,selection:sitemap,reobservationRunId:123})).mergedSha,merged);
 assert.equal(valid.count(),3);assert.equal(valid.writes.length,1);
 for(const ids of [[124,123,123],[123,124,123],[123,123,124],[undefined,123,123],[123,undefined,123],[123,123,undefined]]){
  const m=scenario(ids);await assert.rejects(mergeExact({...m,selection:sitemap,reobservationRunId:123}),/RELEASE_EXACT_EVIDENCE_UNAVAILABLE/);assert.equal(m.writes.length,0);
 }
 for(const id of [0,-1,NaN,"123",null]){
  const m=scenario([123,123,123]);await assert.rejects(mergeExact({...m,selection:sitemap,reobservationRunId:id}),/RELEASE_EXACT_EVIDENCE_UNAVAILABLE/);assert.equal(m.writes.length,0);
 }
 // Existing scheduled scan has no wake ID; it may consume a newer valid proof.
 const scheduled=scenario([123,124,125]);assert.equal((await mergeExact({...scheduled,selection:sitemap})).mergedSha,merged);
 const catalog=mock();await assert.rejects(mergeExact({...catalog,selection,reobservationRunId:123}),/RELEASE_EXACT_EVIDENCE_UNAVAILABLE/);assert.equal(catalog.writes.length,0);
});
