import test from "node:test";
import assert from "node:assert/strict";
import {browserRequiredNames,LEGACY_BROWSER_NAMES,SHARDED_BROWSER_NAMES} from "../../scripts/tractorvs-browser-checks.mjs";
import {authorization,assessOwnerEvidence,missingOwnerChecks,allowedSkip,conditionalSkipEvidence,pendingOwnerChecks,waitForOwnerEvidence,matchesAuthorizedPR,ownerPRReadiness,ownerPRReadinessDiagnostic,OWNER_BLOCKED_COMPLETE,OWNER,OWNER_ID,WORKFLOW} from "../../scripts/tractorvs-owner-test-release-policy.mjs";
import {REPO,requiredCandidateChecks} from "../../scripts/tractorvs-protected-candidate-policy.mjs";
const head="a".repeat(40),base="b".repeat(40),now=Date.parse("2026-11-27T17:00:00Z");
const env={GITHUB_REPOSITORY:REPO,GITHUB_REF:"refs/heads/main",GITHUB_WORKFLOW_REF:REPO+"/"+WORKFLOW+"@refs/heads/main",GITHUB_ACTOR:OWNER,GITHUB_TRIGGERING_ACTOR:OWNER,GITHUB_ACTOR_ID:String(OWNER_ID),GITHUB_EVENT_NAME:"issue_comment",GITHUB_SHA:base};
const date=new Date(now).toISOString(),user={login:OWNER,id:OWNER_ID};
const event={action:"created",sender:user,issue:{number:42,pull_request:{}},comment:{id:42,body:"TRACTORVS TEST RELEASE "+head+" "+base,author_association:"OWNER",user,created_at:date,updated_at:date}};
const selection={number:42,head,base,commentId:42};
test("owner exact authorization rejects wrong actor, fork, edited/expired comment, old main, wrong workflow",()=>{
 assert.deepEqual(authorization(event,env,now),selection);
 for(const change of [{GITHUB_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:"other"},{GITHUB_ACTOR_ID:"1"},{GITHUB_REF:"refs/heads/other"},{GITHUB_SHA:head},{GITHUB_WORKFLOW_REF:"other"},{GITHUB_EVENT_NAME:"schedule"}])assert.equal(authorization(event,{...env,...change},now),null);
 assert.equal(authorization({...event,action:"edited"},env,now),null);
 assert.equal(authorization({...event,comment:{...event.comment,user:{login:OWNER,id:1}}},env,now),null);
 assert.equal(authorization({...event,comment:{...event.comment,updated_at:"different"}},env,now),null);
 assert.equal(authorization(event,env,now+7200001),null);
});
test("legacy and full sharded matrices only; missing shard remains required",()=>{
 assert.deepEqual(browserRequiredNames([]),LEGACY_BROWSER_NAMES);
 assert.deepEqual(browserRequiredNames([{name:SHARDED_BROWSER_NAMES[0]}]),SHARDED_BROWSER_NAMES);
 assert.equal(browserRequiredNames([{name:LEGACY_BROWSER_NAMES[0]},{name:SHARDED_BROWSER_NAMES[0]}]),null);
 assert.equal(browserRequiredNames([{name:"browser-projects (fake)"}]),null);
});
function fixture(sharded){
 const runs=[],names=sharded?SHARDED_BROWSER_NAMES:LEGACY_BROWSER_NAMES,req=[...requiredCandidateChecks("sitemap").filter(r=>!r.name.startsWith("browser-projects (")),...names.map(name=>({name,appId:15368,path:".github/workflows/playwright-accessibility.yml",event:"pull_request"}))];
 const checks=req.map((r,i)=>{const id=i+1,runId=100+i;if(r.path)runs.push({id:runId,path:r.path,event:r.event,head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},status:"completed",conclusion:"success"});return {id,name:r.name,app:{id:r.appId},head_sha:head,status:"completed",conclusion:"success",details_url:"https://github.com/"+REPO+"/actions/runs/"+runId+"/job/"+id};});
 return {selection,checks,runs,statuses:[]};
}
test("release evidence rejects missing/failed shard, fake workflow, other failed status and added DB risk without RLS checks",()=>{
 for(const sharded of [false,true]){
  const f=fixture(sharded);assert.equal(assessOwnerEvidence(f),true);
  assert.equal(assessOwnerEvidence({...f,checks:f.checks.slice(1)}),false);
  assert.equal(assessOwnerEvidence({...f,checks:f.checks.filter(c=>c.name!==(sharded?SHARDED_BROWSER_NAMES[3]:LEGACY_BROWSER_NAMES[2]))}),false);
  assert.equal(assessOwnerEvidence({...f,runs:f.runs.slice(1)}),false);
  assert.equal(assessOwnerEvidence({...f,statuses:[{context:"unknown",state:"failure"}]}),false);
  assert.equal(assessOwnerEvidence({...f,files:[{filename:"supabase/migrations/x.sql"}]}),false);
 }
});
test("exact same repository PR only; drafts and outdated SHA rejected",()=>{
 const pr={number:42,state:"open",draft:false,user,head:{sha:head,ref:"ci/reviewed",repo:{full_name:REPO}},base:{sha:base,ref:"main",repo:{full_name:REPO}},mergeable:true,mergeable_state:"clean",changed_files:1,title:"Reviewed improvement"};
 const files=[{filename:"site/tests/x.mjs"}];assert.equal(matchesAuthorizedPR(pr,selection,files),true);
 assert.equal(matchesAuthorizedPR({...pr,draft:true},selection,files),false);
 assert.equal(matchesAuthorizedPR({...pr,title:"TEST only"},selection,files),false);
 assert.equal(matchesAuthorizedPR({...pr,head:{...pr.head,sha:base}},selection,files),false);
 assert.equal(matchesAuthorizedPR(pr,selection,[]),false);
});

// Recorded #790 failure class: successful read-only checks paired with intentional production-only skips.
test("conditional PR jobs require same successful workflow run and read-only prerequisite",()=>{
 const f=fixture(true);
 const kinds=[["tractorvs-sitemap-history","tests",["build_and_reconcile","protected_candidate"]],["tractorvs-publication-autosync","tests",["sync_public_only","protected_candidate"]],["tractorvs-forum-publication-autosync","validate",["sync","protected_candidate"]],["tractorvs-forum-translation","check",["status"]]];
 let id=2000;
 for(const [workflow,prerequisite,names] of kinds){
  const run={id:id++,path:".github/workflows/"+workflow+".yml",event:"pull_request",head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},status:"completed",conclusion:"success"};
  const mk=(name,conclusion)=>{const job=id++;return {id:job,name,app:{id:15368},head_sha:head,status:"completed",conclusion,details_url:"https://github.com/"+REPO+"/actions/runs/"+run.id+"/job/"+job};};
  const good=mk(prerequisite,"success");
  for(const name of names){
   const c=mk(name,"skipped");const checks=[good,c];
   assert.equal(allowedSkip(c,[run],head,checks),true);
   for(const rows of [[c],[{...good,conclusion:"failure"},c],[{...good,head_sha:base},c],[good,good,c],[{...good,details_url:good.details_url.replace("/runs/"+run.id+"/","/runs/999/")},c]])assert.equal(allowedSkip(c,[run],head,rows),false);
   for(const bad of [{...run,event:"push"},{...run,conclusion:"failure"},{...run,head_sha:base},{...run,path:".github/workflows/other.yml"},{...run,head_repository:{full_name:"other/repo"}}])assert.equal(allowedSkip(c,[bad],head,checks),false);
   assert.equal(allowedSkip({...c,name:"unknown"},[run],head,checks),false);
   assert.equal(allowedSkip({...c,app:{id:1}},[run],head,checks),false);
  }
 }
 assert.equal(assessOwnerEvidence({...f,files:[{filename:"AGENTS.md"}]}),false);
 assert.equal(assessOwnerEvidence({...f,files:[{filename:"scripts/tractorvs-publication-candidate.mjs"}]}),false);
 assert.equal(assessOwnerEvidence({...f,files:[{filename:"site/src/components/AnalyticsConsent.astro"}]}),false);
});

test("early owner TEST waits for complete evidence, then releases without hourly scheduler",async()=>{
 const sequence=[null,null,true];const pauses=[],reports=[];
 assert.equal(await waitForOwnerEvidence(async()=>sequence.shift(),{attempts:4,pause:async ms=>pauses.push(ms),report:s=>reports.push(s)}),true);
 assert.deepEqual(pauses,[30000,30000]);assert.equal(reports.length,1);
 assert.equal(await waitForOwnerEvidence(async()=>false,{pause:async()=>assert.fail("closed PR must not retry")}),false);
 await assert.rejects(waitForOwnerEvidence(async()=>{throw Error("Main changed");},{pause:async()=>assert.fail("invalid authorization must not retry")}),/Main changed/);
 await assert.rejects(waitForOwnerEvidence(async()=>null,{attempts:2,pause:async()=>{}}),/bounded wait expired/);
 await assert.rejects(waitForOwnerEvidence(async()=>undefined,{attempts:2,pause:async()=>{}}),/Invalid owner evidence result/);
 await assert.rejects(waitForOwnerEvidence(async()=>true,{attempts:41}),/Invalid owner evidence attempts/);
});
test("pending technical inventory never converts terminal checks into success",()=>{
 assert.equal(pendingOwnerChecks([]),true);
 assert.equal(pendingOwnerChecks([{status:"queued",conclusion:null}]),true);
 assert.equal(pendingOwnerChecks([{status:"completed",conclusion:"success"}]),false);
 assert.equal(pendingOwnerChecks([{status:"completed",conclusion:"neutral"}]),false);
 for(const conclusion of ["failure","cancelled","timed_out","action_required","stale","startup_failure"])assert.throws(()=>pendingOwnerChecks([{status:"completed",conclusion},{status:"in_progress"}]),/Terminal technical check/);
});

// Keep the durable operator instruction consistent with the pre-armed executor.
test("operator instructions arm TEST before completion while retaining merge gates",async()=>{
 const {readFile}=await import("node:fs/promises");
 const guide=await readFile(new URL("../../AGENTS.md",import.meta.url),"utf8");
 assert.match(guide,/PR hazır olup testler başlatıldığında/);
 assert.match(guide,/testlerin bitmesini beklemeden, salt okunur korumalı owner TEST taramasını/);
 assert.match(guide,/Merge yalnız tüm zorunlu kontroller başarılı ve yayın koşulları sağlanmışsa gerçekleşir/);
 assert.doesNotMatch(guide,/TEST kapsamında tüm kontroller başarılı olunca güvenilir repo sahibi kimliğinden exact/);
 const policy=await readFile(new URL("../../.github/workflows/tractorvs-owner-test-release.yml",import.meta.url),"utf8");
 const scan=policy.slice(policy.indexOf("  scan:"),policy.indexOf("  merge:"));
 assert.match(scan,/timeout-minutes: 45/);
 assert.doesNotMatch(scan,/APP_PRIVATE_KEY|APP_ID|secure-publisher/);
 assert.match(policy,/needs\.scan\.outputs\.ready == 'true'/);
});

 test("conditional evidence never grants permission before its originating run completes",()=>{
 const run={id:123,path:".github/workflows/tractorvs-sitemap-history.yml",event:"pull_request",head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},status:"in_progress",conclusion:null};
 const job=(id,name,conclusion)=>({id,name,app:{id:15368},head_sha:head,status:"completed",conclusion,details_url:"https://github.com/"+REPO+"/actions/runs/123/job/"+id});
 const good=job(1,"tests","success"),skip=job(2,"protected_candidate","skipped");
 assert.equal(conditionalSkipEvidence(skip,[run],head,[good,skip]),"pending");
 assert.equal(allowedSkip(skip,[run],head,[good,skip]),false);
 assert.equal(conditionalSkipEvidence(skip,[{...run,status:"completed",conclusion:"success"}],head,[good,skip]),"verified");
 assert.equal(conditionalSkipEvidence(skip,[{...run,status:"completed",conclusion:"failure"}],head,[good,skip]),"invalid");
 assert.equal(conditionalSkipEvidence(skip,[run],head,[skip]),"invalid");
 });

 test("permanent operator record binds shared conditional proof and exact release recovery",async()=>{
 const {readFile}=await import("node:fs/promises");
 const guide=await readFile(new URL("../../AGENTS.md",import.meta.url),"utf8");
 const doc=await readFile(new URL("../docs/release-readiness-conditional-jobs-20261128.md",import.meta.url),"utf8");
 assert.match(guide,/site\/docs\/release-readiness-conditional-jobs-20261128\.md/);
 assert.match(guide,/conditionalSkipEvidence/);
 assert.match(guide,/Kapalı fakat unmerged PR yayın sayılmaz/);
 for(const evidence of ["46117725171","46131004893","46131210132","bec88f046230f44e5b504440a16f4337c568e10b"])assert.ok(doc.includes(evidence));
 });


test("live research QA changes trigger the mandatory owner TEST browser and sitemap checks",async()=>{
 const {readFileSync}=await import("node:fs");
 const paths=[".github/workflows/tractorvs-nonforum-research-qa.yml","site/e2e-live/tractorvs-research.spec.mjs","site/playwright.research.config.mjs","site/scripts/verify-research-qa-report.mjs","site/tests/research-qa-report.test.mjs"];
 for(const workflow of ["playwright-accessibility","tractorvs-sitemap-history"]){
  const yaml=readFileSync(new URL("../../.github/workflows/"+workflow+".yml",import.meta.url),"utf8");
  const pr=yaml.split("\n  pull_request:")[1]?.split(/\n  [a-z_]+:|\nconcurrency:/)[0]??"";
  for(const path of paths)assert.ok(pr.includes('      - "'+path+'"'),workflow+" missing "+path);
 }
});

test("early scan waits for transient mergeability but final release remains strict",()=>{
 const pr={number:42,state:"open",draft:false,user,head:{sha:head,ref:"ci/reviewed",repo:{full_name:REPO}},base:{sha:base,ref:"main",repo:{full_name:REPO}},mergeable:true,mergeable_state:"clean",changed_files:1,title:"Reviewed improvement"};
 const files=[{filename:"site/tests/x.mjs"}],pending=[{status:"in_progress",conclusion:null}],done=[{status:"completed",conclusion:"success"}];
 assert.equal(ownerPRReadiness(pr,selection,files,done),"verified");
 for(const transient of [{...pr,mergeable:null,mergeable_state:"unknown"},{...pr,mergeable:true,mergeable_state:"blocked"}]){
  assert.equal(ownerPRReadiness(transient,selection,files,pending),"pending");
  assert.equal(matchesAuthorizedPR(transient,selection,files),false);
 }
 for(const invalid of [{...pr,mergeable:false,mergeable_state:"dirty"},{...pr,draft:true},{...pr,requested_reviewers:[{}]},{...pr,head:{...pr.head,sha:base}},{...pr,mergeable:true,mergeable_state:"behind"}])assert.equal(ownerPRReadiness(invalid,selection,files,pending),"invalid");
 assert.equal(ownerPRReadiness({...pr,mergeable_state:"blocked"},selection,files,done),"invalid");
 assert.throws(()=>ownerPRReadiness({...pr,mergeable_state:"blocked"},selection,files,[{status:"completed",conclusion:"failure"}]),/Terminal technical check/);
});
test("dependency-upgrade conditional skips need exact same-run successful prerequisites",()=>{
 const cases=[
 ["tractor-research-batch",["process"],["test"]],
 ["tractorvs-tym-three-production-sha",["public_production_sha"],["offline_source_and_sha_regression"]],
 ["tractorvs-forum-live-visibility-watchdog",["live","protected_recovery"],["tests"]],
 ["tractorvs-search-discovery",["live_discovery"],["regression"]],
 ["tractorvs-free-oem-collector",["collect"],["test"]],
 ["tractorvs-local-m2m100",["synthetic"],["offline","dependency-smoke"]]];
 let id=3000;
 for(const [workflow,names,prereqs] of cases){
  const run={id:id++,path:".github/workflows/"+workflow+".yml",event:"pull_request",head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},status:"completed",conclusion:"success"};
  const mk=(name,conclusion)=>{const job=id++;return {id:job,name,app:{id:15368},head_sha:head,status:"completed",conclusion,details_url:"https://github.com/"+REPO+"/actions/runs/"+run.id+"/job/"+job};};
  const good=prereqs.map(name=>mk(name,"success"));
  for(const name of names){
   const skip=mk(name,"skipped"),checks=[...good,skip];
   assert.equal(allowedSkip(skip,[run],head,checks),true);
   assert.equal(conditionalSkipEvidence(skip,[{...run,status:"in_progress",conclusion:null}],head,checks),"pending");
   assert.equal(allowedSkip(skip,[run],head,checks.slice(1)),false);
   assert.equal(allowedSkip(skip,[run],head,[{...good[0],conclusion:"failure"},...checks.slice(1)]),false);
   assert.equal(allowedSkip(skip,[{...run,event:"workflow_dispatch"}],head,checks),false);
   assert.equal(allowedSkip({...skip,head_sha:base},[run],head,checks),false);
   assert.equal(allowedSkip({...skip,name:"unknown"},[run],head,checks),false);
  }
 }
});

test("914 scan diagnostics distinguish exact identity failures without relaxing gate",()=>{
 const pr={number:42,state:"open",draft:false,user,head:{sha:head,ref:"ci/reviewed",repo:{full_name:REPO}},base:{sha:base,ref:"main",repo:{full_name:REPO}},mergeable:true,mergeable_state:"unstable",changed_files:1,title:"Reviewed improvement"};
 const files=[{filename:"site/tests/x.mjs"}];
 assert.deepEqual(ownerPRReadinessDiagnostic(pr,selection,files),{identity:[],mergeable:true,mergeableState:"unstable",reportedFiles:1,observedFiles:1});
 const blocked={...pr,mergeable_state:"blocked"};
 assert.equal(matchesAuthorizedPR(blocked,selection,files),false);
 assert.equal(ownerPRReadiness(blocked,selection,files,[]),"pending");
 assert.equal(ownerPRReadiness(blocked,selection,files,[{status:"completed",conclusion:"success"}]),"invalid");
 const bad={...pr,head:{...pr.head,sha:base},changed_files:2};
 assert.deepEqual(ownerPRReadinessDiagnostic(bad,selection,files).identity,["exact-sha","file-inventory"]);
 assert.equal(matchesAuthorizedPR(bad,selection,files),false);
 assert.equal(ownerPRReadinessDiagnostic({...pr,mergeable_state:"untrusted text"},selection,files).mergeableState,"other");
});


test("GitHub build pilot changes trigger exact-head mandatory browser and sitemap evidence",async()=>{
 const {readFileSync}=await import("node:fs");
 const paths=[".github/workflows/tractorvs-github-pilot-*.yml","site/scripts/github-*.mjs","site/scripts/github-pilot-*.py","site/tests/github-*.test.mjs","site/tests/github_pilot_*.py","site/docs/github-isolated-pilot-*.md",".github/workflows/site-build.yml"];
 for(const workflow of ["playwright-accessibility","tractorvs-sitemap-history"]){
  const yaml=readFileSync(new URL("../../.github/workflows/"+workflow+".yml",import.meta.url),"utf8");
  const pr=yaml.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0]??"";
  for(const path of paths)assert.ok(pr.includes('      - "'+path+'"'),workflow+" missing "+path);
 }
});


// #927 incident: the UI may show every visible check as successful while the
// actual PR CI jobs were never delivered. This is not a publishable candidate.
test("green partial check inventory is pending only in the read-only scan",()=>{
 const pr={number:42,state:"open",draft:false,user,head:{sha:head,ref:"ci/reviewed",repo:{full_name:REPO}},base:{sha:base,ref:"main",repo:{full_name:REPO}},mergeable:true,mergeable_state:"blocked",changed_files:1,title:"Reviewed improvement"};
 const files=[{filename:"site/tests/x.mjs"}];
 for(const sharded of [false,true]){
  const f=fixture(sharded);
  const visible=f.checks.filter(c=>c.name==="CodeQL"||c.name==="Workers Builds: tractorvs-site"||c.name.startsWith("Analyze ("));
  assert.equal(visible.length,5);
  assert.ok(visible.every(c=>c.conclusion==="success"));
  const missing=missingOwnerChecks({selection,files,checks:visible});
  for(const name of ["Verify AGENTS and agent instructions","build","verify_production","browser-smoke","tests","preview_reconcile"])assert.ok(missing.some(x=>x.name===name),name);
  assert.equal(ownerPRReadiness(pr,selection,files,visible),"pending");
  assert.equal(matchesAuthorizedPR(pr,selection,files),false);
  assert.equal(assessOwnerEvidence({...f,files,checks:visible}),false);
  assert.deepEqual(missingOwnerChecks({selection,files,checks:f.checks}),[]);
  assert.equal(ownerPRReadiness(pr,selection,files,f.checks),OWNER_BLOCKED_COMPLETE);
   assert.equal(matchesAuthorizedPR(pr,selection,files),false);
  assert.throws(()=>ownerPRReadiness(pr,selection,files,[...visible,{...f.checks[0],conclusion:"failure"}]),/Terminal technical check/);
  assert.equal(ownerPRReadiness({...pr,draft:true},selection,files,visible),"invalid");
  assert.equal(ownerPRReadiness({...pr,head:{...pr.head,sha:base}},selection,files,visible),"invalid");
  assert.equal(missingOwnerChecks({selection,files,checks:[{...visible[0],head_sha:base}]}),null);
  const wrongProvider=f.checks.map(c=>c.name==="build"?{...c,app:{id:999}}:c);
  assert.ok(missingOwnerChecks({selection,files,checks:wrongProvider}).some(c=>c.name==="build"));
  assert.equal(assessOwnerEvidence({...f,files,checks:wrongProvider}),false);
  const fakeOrigin=f.runs.map(r=>r.path.endsWith("/site-build.yml")?{...r,event:"workflow_dispatch"}:r);
  assert.deepEqual(missingOwnerChecks({selection,files,checks:f.checks}),[]);
  assert.equal(assessOwnerEvidence({...f,files,runs:fakeOrigin}),false);
 }
});

test("missing-inventory diagnostic preserves path-specific counts and rejects mixed browser shards",()=>{
 const f=fixture(true),files=[{filename:"scripts/tractorvs-publication-candidate.mjs"}];
 const missing=missingOwnerChecks({selection,checks:f.checks,files});
 assert.deepEqual(missing.find(x=>x.name==="tests"),{name:"tests",appId:15368,required:2,observed:1});
 assert.ok(missing.some(x=>x.name==="validate"));
 assert.equal(assessOwnerEvidence({...f,files}),false);
 const mix=[...f.checks,{...f.checks[0],name:LEGACY_BROWSER_NAMES[0]}];
 assert.equal(missingOwnerChecks({selection,checks:mix,files:[]}),null);
 assert.equal(assessOwnerEvidence({...f,checks:mix}),false);
});

// #922: a complete green check inventory is not permission to override a
// GitHub block. The read-only loop may observe a later eligible state only.
test("complete-green blocked PR has a short independent observation budget; repeated block never merges",async()=>{
 const pr={number:42,state:"open",draft:false,user,head:{sha:head,ref:"ci/reviewed",repo:{full_name:REPO}},base:{sha:base,ref:"main",repo:{full_name:REPO}},mergeable:true,mergeable_state:"blocked",changed_files:1,title:"Reviewed improvement"};
 const files=[{filename:"site/tests/x.mjs"}],f=fixture(true);
 assert.deepEqual(missingOwnerChecks({selection,checks:f.checks,files}),[]);
 assert.equal(assessOwnerEvidence({...f,files}),true);
 assert.equal(ownerPRReadiness(pr,selection,files,f.checks),OWNER_BLOCKED_COMPLETE);
 assert.equal(matchesAuthorizedPR(pr,selection,files),false);
 const observe=p=>{const state=ownerPRReadiness(p,selection,files,f.checks);if(state==="pending")return null;if(state===OWNER_BLOCKED_COMPLETE)return OWNER_BLOCKED_COMPLETE;if(state==="invalid")throw Error("Invalid PR");return matchesAuthorizedPR(p,selection,files)&&assessOwnerEvidence({...f,files});};
 const seen=[pr,pr,{...pr,mergeable_state:"unstable"}],pauses=[];
 assert.equal(await waitForOwnerEvidence(async()=>observe(seen.shift()),{attempts:3,pause:async ms=>pauses.push(ms)}),true);
 assert.deepEqual(pauses,[30000,30000]);
 await assert.rejects(waitForOwnerEvidence(async()=>observe(pr),{attempts:2,pause:async()=>{}}),/bounded wait expired/);
 let observations=0;const blockedPauses=[],reports=[];
 await assert.rejects(waitForOwnerEvidence(async()=>{observations++;return observe(pr);},{pause:async ms=>blockedPauses.push(ms),report:s=>reports.push(s)}),/complete inventory remains blocked/);
 assert.equal(observations,3);assert.deepEqual(blockedPauses,[30000,30000]);
 assert.equal(reports.filter(s=>s.startsWith("OWNER_TEST_BLOCKED:")).length,3);
 // A transient incomplete observation must not reset the complete-block budget.
 const mixed=[OWNER_BLOCKED_COMPLETE,null,OWNER_BLOCKED_COMPLETE,null,OWNER_BLOCKED_COMPLETE];
 await assert.rejects(waitForOwnerEvidence(async()=>mixed.shift(),{pause:async()=>{}}),/complete inventory remains blocked/);
 assert.equal(mixed.length,0);
 assert.equal(ownerPRReadiness(pr,selection,files,[{...f.checks[0],head_sha:base}]),"invalid");
 assert.equal(ownerPRReadiness(pr,selection,files,[...f.checks,{...f.checks[0],name:LEGACY_BROWSER_NAMES[0]}]),"invalid");
 assert.equal(ownerPRReadiness({...pr,requested_reviewers:[{}]},selection,files,f.checks),"invalid");
 assert.equal(ownerPRReadiness({...pr,mergeable:false,mergeable_state:"dirty"},selection,files,f.checks),"invalid");
 assert.throws(()=>ownerPRReadiness(pr,selection,files,[{...f.checks[0],conclusion:"failure"},...f.checks.slice(1)]),/Terminal technical check/);
});
