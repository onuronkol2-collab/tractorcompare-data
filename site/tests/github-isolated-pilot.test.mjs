import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifyPilotIdentity,isolatedConfig,productionAccount,pilotName,verifyPilotInventory,verifyPilotBundleLayout,pilotBudget} from "../scripts/github-isolated-pilot.mjs";
const sha="a".repeat(40),expected={commit:sha,runId:"1",attempt:"1"};
const manifest={schema:1,repository:"onuronkol2-collab/tractorcompare-data",commit:sha,runId:"1",attempt:"1",workflowRef:"onuronkol2-collab/tractorcompare-data/.github/workflows/tractorvs-github-pilot-package.yml@refs/heads/main",event:"workflow_dispatch",ref:"refs/heads/main",kind:"shadow-no-deploy",productionEligible:false,releasePages:30,node:"26.14.0",npm:"12.2.3"};
test("pilot rejects mixed SHA, PR, stale run, attempts and production eligibility",()=>{
 assert.equal(verifyPilotIdentity(manifest,expected),true);
 for(const change of [{commit:"b".repeat(40)},{ref:"refs/pull/1/merge"},{event:"pull_request"},{runId:"2"},{attempt:"2"},{productionEligible:true},{node:"26.13.1"}])assert.throws(()=>verifyPilotIdentity({...manifest,...change},expected));
});
test("isolated config never targets production or uses routes or asset-first",()=>{
 const source={compatibility_date:"2026-11-29",name:"tractorvs-site",routes:["tractorvs.com/*"],vars:{LIVE:"secret"},assets:{run_worker_first:false}};
 assert.throws(()=>isolatedConfig(source,productionAccount),/separate/);
 assert.throws(()=>isolatedConfig(source,""),/separate/);
 const config=isolatedConfig(source,"b".repeat(32));
 assert.equal(config.name,pilotName);assert.equal(config.workers_dev,false);assert.equal(config.preview_urls,true);assert.equal(config.assets.run_worker_first,true);assert.equal(config.no_bundle,true);assert.equal(config.routes,undefined);assert.equal(config.vars,undefined);
});

test("observed 526 MiB pilot inventory fits fixed limits; excessive totals and oversized files fail",()=>{
 const digest="a".repeat(64);
 const files=(total,chunk=25*1024*1024)=>Array.from({length:Math.ceil(total/chunk)},(_,i)=>({path:"asset-"+String(i).padStart(5,"0"),bytes:Math.min(chunk,total-i*chunk),sha256:digest}));
 const workerFiles=[{path:"README.md",bytes:115,sha256:digest},{path:"index.js",bytes:122732,sha256:digest},{path:"index.js.map",bytes:204561,sha256:digest}];
 const actual={staticFiles:files(551701711),workerFiles};
 assert.equal(verifyPilotInventory(actual).staticBytes,551701711);
 assert.equal(verifyPilotInventory({...actual,staticFiles:files(pilotBudget.staticBytes)}).staticBytes,pilotBudget.staticBytes);
 assert.throws(()=>verifyPilotInventory({...actual,staticFiles:files(pilotBudget.staticBytes+1)}),/byte budget exceeded: observed=/);
 assert.throws(()=>verifyPilotInventory({...actual,staticFiles:files(pilotBudget.staticFileBytes+1,pilotBudget.staticFileBytes+1)}),/invalid file digest\/size/);
 assert.throws(()=>verifyPilotInventory({...actual,staticFiles:Array.from({length:20001},(_,i)=>({path:String(i).padStart(5,"0"),bytes:0,sha256:digest}))}),/file count/);
 verifyPilotBundleLayout(workerFiles);
 assert.throws(()=>verifyPilotBundleLayout([...workerFiles,{path:"extra.mjs",bytes:1}]),/unreviewed bundle/);
 assert.throws(()=>verifyPilotBundleLayout([{path:"README.md",bytes:4097},{path:"index.js",bytes:1}]),/unreviewed bundle/);
 assert.throws(()=>verifyPilotBundleLayout([{path:"README.md",bytes:115}]),/entrypoint/);
});
test("pilot compressed and extracted ceilings match the authenticated extractor",()=>{
 const py=readFileSync(new URL("../scripts/github-pilot-extract.py",import.meta.url),"utf8");
 for(const [key,value] of [["LIMIT",pilotBudget.extractedBytes],["ARCHIVE_LIMIT",pilotBudget.archiveBytes],["DIST_LIMIT",pilotBudget.staticBytes],["BUNDLE_LIMIT",pilotBudget.workerBytes]]){
  const line=py.split("\n").find(x=>x.startsWith(key+" = "));
  const match=line?.match(/= (\d+) \* 1024 \* 1024$/);
  assert.ok(match,key);assert.equal(Number(match[1])*1024*1024,value,key);
 }
 const workflow=readFileSync(new URL("../../.github/workflows/tractorvs-github-pilot-package.yml",import.meta.url),"utf8");
 assert.match(workflow,/pilotBudget\.archiveBytes/);
 assert.match(workflow,/retention-days: 1/);
});
