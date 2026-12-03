import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {REPO,requiredCandidateChecks,assertProtectedReleaseRule,evaluateCandidateChecks,trustedIndependentRun,INDEPENDENT_CONTEXT} from "../../scripts/tractorvs-protected-candidate-policy.mjs";
import {SITEMAP_REOBS_CONTEXT,SITEMAP_REOBS_DESCRIPTION,SITEMAP_REOBS_PATH,sitemapReobservationWindow,sitemapReobservationTrigger,ownerSitemapRecoveryEvent} from "../../scripts/tractorvs-sitemap-reobservation-policy.mjs";
const head="a".repeat(40),base="b".repeat(40),now=Date.parse("2026-11-27T16:00:00Z");
const rule={id:28247144,target:"branch",source:REPO,enforcement:"active",bypass_actors:[],conditions:{ref_name:{include:["~DEFAULT_BRANCH"],exclude:[]}},rules:[{type:"deletion"},{type:"non_fast_forward"},{type:"pull_request"},{type:"required_status_checks",parameters:{strict_required_status_checks_policy:true,do_not_enforce_on_create:false,required_status_checks:[{context:"Verify AGENTS and agent instructions",integration_id:15368}]}}]};
test("reject disabled, bypassed, incomplete or wrongly targeted protection",()=>{
 assert.equal(assertProtectedReleaseRule(rule),true);
 for(const r of [{...rule,enforcement:"disabled"},{...rule,bypass_actors:[{}]},{...rule,rules:rule.rules.slice(0,3)},{...rule,conditions:{ref_name:{include:["refs/heads/other"],exclude:[]}}}])assert.throws(()=>assertProtectedReleaseRule(r));
});
function fixture(kind){
 const runs=[],checks=requiredCandidateChecks(kind).map((r,i)=>{
 const id=i+1,runId=i+100;
 if(r.path)runs.push({id:runId,path:r.path,event:r.event,head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO}});
 return {id,name:r.name,app:{id:r.appId},head_sha:head,status:"completed",conclusion:"success",details_url:"https://github.com/"+REPO+"/actions/runs/"+runId+"/job/"+id};
 });
 const repoApi="https://api.github.com/repos/"+REPO;
 runs.push({id:999,path:".github/workflows/tractorvs-publication-independent-evidence.yml",event:"pull_request_target",head_sha:head,repository:{full_name:REPO},head_repository:{full_name:REPO},status:"completed",conclusion:"success",pull_requests:[{number:42,url:repoApi+"/pulls/42",head:{sha:head,repo:{url:repoApi}},base:{sha:base,ref:"main",repo:{url:repoApi}}}]});
 const statuses=[{context:INDEPENDENT_CONTEXT,state:"success",creator:{login:"github-actions[bot]"},target_url:"https://github.com/"+REPO+"/actions/runs/999",updated_at:new Date(now).toISOString()}];
 let sourceAt;
 if(kind==="sitemap"){
  sourceAt=new Date(now-30*60_000).toISOString();
  statuses[0].updated_at=new Date(now-25*60_000).toISOString();
  const initial=runs.at(-1);
  Object.assign(initial,{run_started_at:new Date(now-27*60_000).toISOString(),updated_at:new Date(now-24*60_000).toISOString()});
  const branch="ops/publication-candidate/sitemap/"+base.slice(0,12)+"-"+head.slice(0,16);
  const browserId=Number(checks.find(c=>c.name==="browser-smoke").details_url.split("/")[7]);
  const browser=runs.find(r=>r.id===browserId);
  const link={url:repoApi+"/pulls/42",number:42,head:{sha:head,ref:branch,repo:{url:repoApi}},base:{sha:base,ref:"main",repo:{url:repoApi}}};
  Object.assign(browser,{status:"completed",conclusion:"success",head_branch:branch,pull_requests:[link],updated_at:new Date(now-3*60_000).toISOString()});
  runs.splice(runs.length-1,0,{id:1000,path:SITEMAP_REOBS_PATH,event:"workflow_run",head_sha:base,head_branch:"main",repository:{full_name:REPO},head_repository:{full_name:REPO},status:"completed",conclusion:"success",display_title:"Sitemap re-observation after browser run "+browserId,run_started_at:new Date(now-2*60_000).toISOString(),updated_at:new Date(now-30_000).toISOString()});
  statuses.push({context:SITEMAP_REOBS_CONTEXT,state:"success",creator:{login:"github-actions[bot]"},description:SITEMAP_REOBS_DESCRIPTION,target_url:"https://github.com/"+REPO+"/actions/runs/1000",updated_at:new Date(now-60_000).toISOString()});
 }
 return {number:42,kind,sha:head,base,checks,runs,statuses,now,sourceAt};
}
test("all category evidence required, exact workflow origin resolves duplicate tests",()=>{
 for(const kind of ["catalog","forum","sitemap"]){
  const x=fixture(kind);assert.equal(evaluateCandidateChecks(x).state,"success");
  assert.notEqual(evaluateCandidateChecks({...x,checks:x.checks.slice(1)}).state,"success");
  assert.notEqual(evaluateCandidateChecks({...x,checks:x.checks.map((c,i)=>i?c:{...c,conclusion:"skipped"})}).state,"success");
  assert.notEqual(evaluateCandidateChecks({...x,runs:x.runs.slice(1)}).state,"success");
  assert.notEqual(evaluateCandidateChecks({...x,statuses:[]}).state,"success");
  assert.notEqual(evaluateCandidateChecks({...x,now:now+21*60000}).state,"success");
 }
});
test("all three existing writers are mutually exclusive with gated reusable path",()=>{
 for(const n of ["tractorvs-publication-autosync","tractorvs-forum-publication-autosync","tractorvs-sitemap-history"]){
  const s=readFileSync(new URL("../../.github/workflows/"+n+".yml",import.meta.url),"utf8");
  assert.match(s,/vars\.TRACTORVS_PR_ONLY_CUTOVER != 'true'/);assert.match(s,/vars\.TRACTORVS_PR_ONLY_CUTOVER == 'true'/);assert.match(s,/uses: \.\/\.github\/workflows\/tractorvs-integrated-publication-pilot\.yml/);
 }
});

test("protected release requires exact complete new browser matrix from its trusted workflow",()=>{
 const names=["browser-projects (chromium, chromium, 1/1, chromium)","browser-projects (firefox, firefox, 1/1, firefox)","browser-projects (webkit, webkit, 1/2, webkit-shard-1)","browser-projects (webkit, webkit, 2/2, webkit-shard-2)","browser-projects (mobile-chromium, chromium, 1/1, mobile-chromium)"];
 const workflow=readFileSync(new URL("../../.github/workflows/playwright-accessibility.yml",import.meta.url),"utf8");
 const entries=[...workflow.matchAll(/- project: ([\w-]+)\n +engine: ([\w-]+)\n +shard: '(\d+\/\d+)'\n +evidence: ([\w-]+)/g)].map(m=>"browser-projects ("+m.slice(1).join(", ")+")");
 assert.deepEqual([...entries].sort(),[...names].sort());
 for(const kind of ["catalog","forum","sitemap","forum-recovery"]){const x=fixture(kind);assert.deepEqual(requiredCandidateChecks(kind).filter(r=>r.name.startsWith("browser-projects (")).map(r=>r.name),names);for(const name of names){assert.notEqual(evaluateCandidateChecks({...x,checks:x.checks.filter(c=>c.name!==name)}).state,"success");assert.equal(evaluateCandidateChecks({...x,checks:x.checks.map(c=>c.name===name?{...c,conclusion:"failure"}:c)}).state,"failure");}}
});


test("limited token may omit bypass actors only on the exact owner-attested ruleset revision",()=>{
 const {bypass_actors,...limited}=rule;
 const pinned={...limited,node_id:"RRS_lACqUmVwb3NpdG9yec5W49omzgGvBGg",updated_at:"2026-11-27T19:56:36.616+03:00",current_user_can_bypass:"never"};
 assert.equal(assertProtectedReleaseRule(pinned),true);
 assert.equal(assertProtectedReleaseRule({...pinned,updated_at:"2026-11-27T16:56:36.616Z"}),true);
 for(const x of [limited,{...pinned,updated_at:"2026-11-27T20:00:00+03:00"},{...pinned,node_id:"wrong"},{...pinned,bypass_actors:null},{...pinned,bypass_actors:[{}]},{...pinned,current_user_can_bypass:"always"},{...pinned,enforcement:"disabled"},{...pinned,rules:rule.rules.slice(0,3)}])assert.throws(()=>assertProtectedReleaseRule(x));
});

test("independent target event binds exact PR head and trusted base rather than run head alone",()=>{
 const x=fixture("sitemap"),run=x.runs.at(-1),p=run.pull_requests[0],s=x.statuses[0],selection={number:42,head,base};
 assert.equal(trustedIndependentRun(s,x.runs,selection),true);
 for(const bad of [{...run,head_sha:base},{...run,pull_requests:[]},{...run,pull_requests:[{...p,number:43}]},{...run,pull_requests:[{...p,base:{...p.base,sha:head}}]},{...run,pull_requests:[{...p,base:{...p.base,ref:"other"}}]},{...run,pull_requests:[{...p,head:{...p.head,repo:{url:"https://api.github.com/repos/other/repo"}}}]},{...run,pull_requests:[p,p]},{...run,head_repository:{full_name:"other/repo"}},{...run,conclusion:"failure"},{...run,event:"workflow_run"}]){
  const runs=[...x.runs.slice(0,-1),bad];
  assert.notEqual(evaluateCandidateChecks({...x,runs}).state,"success");
 }
 assert.equal(trustedIndependentRun({...s,creator:{login:"other[bot]"}},x.runs,selection),false);
 const dispatch={...run,event:"workflow_dispatch",head_sha:base,pull_requests:[]};
 assert.equal(trustedIndependentRun(s,[dispatch],selection),true);
 assert.equal(trustedIndependentRun(s,[{...dispatch,head_sha:head}],selection),false);
 assert.notEqual(evaluateCandidateChecks({...x,now:now+21*60000}).state,"success");
});

test("post-browser sitemap observation preserves real dates and the twenty-minute fresh evidence window",()=>{
 const x=fixture("sitemap"),proof=x.statuses[1],initial=x.statuses[0],refresh=x.runs.find(r=>r.id===1000);
 assert.equal(evaluateCandidateChecks(x).freshUntil,Date.parse(refresh.run_started_at)+20*60_000);
 assert.equal(evaluateCandidateChecks({...x,statuses:[initial]}).state,"pending");
 for(const bad of [{...refresh,head_sha:head},{...refresh,status:"in_progress"},{...refresh,conclusion:"failure"},{...refresh,event:"pull_request"},{...refresh,display_title:"Sitemap re-observation after browser run 9999"},{...refresh,run_started_at:new Date(now-40*60_000).toISOString()}]){
  assert.notEqual(evaluateCandidateChecks({...x,runs:x.runs.map(r=>r.id===1000?bad:r)}).state,"success");
 }
 for(const bad of [{...proof,state:"failure"},{...proof,creator:{login:"owner"}},{...proof,description:"other"},{...proof,updated_at:new Date(now+60_000).toISOString()}])assert.notEqual(evaluateCandidateChecks({...x,statuses:[initial,bad]}).state,"success");
 for(const at of [undefined,new Date(now-3*60*60_000).toISOString(),new Date(now-60*60_000).toISOString(),new Date(now+60_000).toISOString()])assert.notEqual(evaluateCandidateChecks({...x,sourceAt:at}).state,"success");
 assert.notEqual(evaluateCandidateChecks({...x,statuses:[{...initial,updated_at:new Date(now-60_000).toISOString()},proof]}).state,"success");
 assert.equal(sitemapReobservationWindow({sourceAt:x.sourceAt,initialAt:initial.updated_at,observationStartedAt:refresh.run_started_at,proofAt:proof.updated_at,now:now+21*60_000}),null);
 const browser=x.runs.find(r=>r.id!==1000&&r.pull_requests?.[0]?.head?.ref?.startsWith("ops/publication-candidate/sitemap/"));
 const link=browser.pull_requests[0],empty={...browser,pull_requests:[]};
 const association={...link,state:"open",draft:false,title:"Publication candidate: sitemap",user:{login:"tractorvs-secure-publisher[bot]"},head:{...link.head,repo:{full_name:REPO}},base:{...link.base,repo:{full_name:REPO}}};
 const runs=x.runs.map(r=>r.id===browser.id?empty:r);
 assert.notEqual(evaluateCandidateChecks({...x,runs}).state,"success");
 assert.equal(evaluateCandidateChecks({...x,runs,associatedPRs:[association]}).state,"success");
 assert.notEqual(evaluateCandidateChecks({...x,runs,associatedPRs:[association,association]}).state,"success");
});

// An event delivery failure is not an approval. Manual recovery must be
// tied to the same trusted workflow, owner, exact candidate and browser run.
test("owner-only missed sitemap observation event recovery stays fail closed",()=>{
 const x=fixture("sitemap"),refresh=x.runs.find(r=>r.id===1000),owner={login:"onuronkol2-collab",id:356616554};
 const recovered={...refresh,event:"workflow_dispatch",actor:owner,triggering_actor:owner};
 const evidence=run=>({...x,runs:x.runs.map(r=>r.id===1000?run:r)});
 assert.equal(evaluateCandidateChecks(evidence(recovered)).state,"success");
 const actorEnv={GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:owner.login,GITHUB_ACTOR_ID:String(owner.id),GITHUB_TRIGGERING_ACTOR:owner.login};
 assert.equal(ownerSitemapRecoveryEvent(actorEnv),true);
 for(const bad of [{GITHUB_ACTOR:"other"},{GITHUB_ACTOR_ID:"1"},{GITHUB_ACTOR_ID:undefined},{GITHUB_TRIGGERING_ACTOR:"other"},{GITHUB_EVENT_NAME:"pull_request"}])assert.equal(ownerSitemapRecoveryEvent({...actorEnv,...bad}),false);
 for(const bad of [{actor:undefined},{actor:{...owner,id:1}},{triggering_actor:undefined},{triggering_actor:{...owner,login:"other"}},{head_sha:head},{head_branch:"other"},{path:"other"},{display_title:"Sitemap re-observation after browser run 9999"},{status:"in_progress"},{conclusion:"failure"}])assert.notEqual(evaluateCandidateChecks(evidence({...recovered,...bad})).state,"success");
 const pending={...recovered,status:"in_progress",conclusion:null};
 assert.ok(sitemapReobservationTrigger(pending,base,{completed:false}));
 assert.equal(sitemapReobservationTrigger(pending,base),null);
 assert.notEqual(evaluateCandidateChecks({...evidence(recovered),statuses:[x.statuses[1]]}).state,"success");
 assert.notEqual(evaluateCandidateChecks({...evidence(recovered),checks:x.checks.slice(1)}).state,"success");
 assert.notEqual(evaluateCandidateChecks({...evidence(recovered),now:now+21*60_000}).state,"success");
});
