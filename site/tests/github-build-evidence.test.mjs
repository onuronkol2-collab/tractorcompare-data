import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,symlink,rm} from "node:fs/promises";
import {join,dirname} from "node:path";
import {tmpdir} from "node:os";
import {inventory,releasePages,shadowIdentity,makeShadowEvidence} from "../scripts/github-build-evidence.mjs";
const sha="a".repeat(40),repo="onuronkol2-collab/tractorcompare-data";
const env={GITHUB_SHA:sha,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:repo,GITHUB_WORKFLOW_REF:repo+"/.github/workflows/tractorvs-production-release-check.yml@refs/heads/main",GITHUB_EVENT_NAME:"push",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ID:"11",GITHUB_RUN_ATTEMPT:"1",TRACTORVS_SHADOW_NPM:"12.2.3"};
test("shadow evidence is never production permission; only exact checkout/event",()=>{
 assert.equal(shadowIdentity(env,sha).productionEligible,false);
 assert.throws(()=>shadowIdentity(env,"b".repeat(40)),/SHA/);
 assert.throws(()=>shadowIdentity({...env,GITHUB_REPOSITORY:"other/repo"},sha),/identity/);
 assert.throws(()=>shadowIdentity({...env,GITHUB_EVENT_NAME:"pull_request_target"},sha),/event/);
 assert.throws(()=>shadowIdentity({...env,GITHUB_REF:"refs/heads/other"},sha),/ref/);
 assert.equal(shadowIdentity({...env,GITHUB_EVENT_NAME:"pull_request",GITHUB_REF:"refs/pull/914/merge"},sha).productionEligible,false);
});
test("all 30 SHA markers, exact files, mutation and symlink rejection",async()=>{
 const root=await mkdtemp(join(tmpdir(),"tractorvs-shadow-"));
 try{
  const dist=join(root,"dist"),bundle=join(root,"bundle"),config=join(root,"wrangler.jsonc"),lock=join(root,"package-lock.json");
  for(const p of releasePages){const file=join(dist,p);await mkdir(dirname(file),{recursive:true});await writeFile(file,'<meta name="tractorvs-release-sha" content="'+sha+'">');}
  await mkdir(bundle);await writeFile(join(bundle,"index.js"),"export default {}");
  await writeFile(config,JSON.stringify({name:"tractorvs-site",main:"./worker/index.js",assets:{directory:"./dist",binding:"ASSETS"}}));await writeFile(lock,"{}");
  const input={env,checkout:sha,dist,bundle,config,lock,now:"2026-12-01T00:00:00Z"};
  const a=await makeShadowEvidence(input);assert.equal(a.manifest.releasePages,30);assert.equal(a.manifest.staticFiles.length,30);assert.equal(a.manifest.productionEligible,false);
  assert.equal((await makeShadowEvidence(input)).sha256,a.sha256);
  await writeFile(join(bundle,"index.js"),"export default {changed:true}");
  assert.notEqual((await makeShadowEvidence(input)).sha256,a.sha256);
  await writeFile(join(dist,"tr/index.html"),"wrong version");
  await assert.rejects(makeShadowEvidence(input),/release marker/);
  await symlink(config,join(bundle,"unsafe-link"));
  await assert.rejects(inventory(bundle),/symlink/);
 }finally{await rm(root,{recursive:true,force:true});}
});
