import test from "node:test";
import assert from "node:assert/strict";
import {verifyPilotIdentity,isolatedConfig,productionAccount,pilotName} from "../scripts/github-isolated-pilot.mjs";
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
