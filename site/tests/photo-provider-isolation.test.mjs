import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {networkFailure,providerPauseMs,extendOpenverseCooldown} from '../scripts/photo-network-diagnostics.mjs';
import {researchIndependentSources} from '../scripts/photo-openverse-independent-batch.mjs';
import {discover} from '../scripts/photo-independent-archives.mjs';
import {emptyQueueState} from '../scripts/photo-provider-queue-draft.mjs';
const day=86400000;
const workflow=readFileSync(new URL('../../.github/workflows/batch-photo-research.yml',import.meta.url),'utf8');
const step=id=>workflow.split(/\n      - name: /).find(s=>s.includes('id: '+id+'\n'));
test('Commons cooldown isolates only Commons steps, preserves independently scoped reports',()=>{
 for(const id of ['inventory','openverse','coverage','public_guard'])assert.match(step(id),/mode == 'deferred'/,id);
 for(const id of ['archive','published']){assert.match(step(id),/mode == 'research'/);assert.doesNotMatch(step(id),/mode == 'deferred'/);}
 assert.match(step('independent'),/steps.coverage.outcome == 'success'/);
 assert.match(step('independent_report'),/tractorvs-independent-photo-research/);
 assert.match(workflow,/deferred\)\s+test "\$INVENTORY_OUTCOME" = "success"/);
 assert.match(workflow,/test "\$ARCHIVE_OUTCOME" = "skipped"/);
 assert.match(workflow,/test "\$INDEPENDENT_REPORT_OUTCOME" = "success"/);
 assert.match(workflow,/PARTIAL_RESEARCH/);
 assert.match(workflow,/node site\/scripts\/photo-research-quality-gate.mjs/);
});
test('fixed diagnostic categories distinguish DNS TLS timeout connection without raw data',()=>{
 for(const [code,kind] of [['ENOTFOUND','dns'],['EAI_AGAIN','dns'],['CERT_HAS_EXPIRED','tls'],['ETIMEDOUT','timeout'],['ECONNRESET','connection']])assert.equal(networkFailure({cause:{code},message:'private-value'}),kind);
 assert.equal(networkFailure({message:'secret'}),'network_or_invalid_response');
});
test('independent pause never reduces other provider state or earlier deadline',()=>{
 const init={version:1,jobs:[],cooldowns:[{provider:'finna',until:999},{provider:'openverse',until:100+3*day}]};
 const s=extendOpenverseCooldown(init,100,day);
 assert.deepEqual(s.cooldowns,[{provider:'finna',until:999},{provider:'openverse',until:100+3*day}]);
 assert.equal(providerPauseMs(429,'172800',100),2*day);
 assert.equal(providerPauseMs(503,null,100),day);
 assert.equal(providerPauseMs(403,null,100),7*day);
 assert.equal(providerPauseMs(429,new Date(100+4*day).toUTCString(),100)>=3*day,true);
 assert.throws(()=>extendOpenverseCooldown(init,100,-1));
});
const pub=(model,id)=>({brand:'McCormick',model,status:'published',tractor_id:id,pageUrl:'https://tractorvs.com/tractors/'+id+'/'});
test('Openverse DNS failure stops further same-provider requests; Retry-After callback preserves deadline',async()=>{
 const rows=[pub('X4.060','a'),pub('X4.070','b')];let calls=0;const pauses=[];
 const report=await researchIndependentSources(rows,{approved:[],delayFn:async()=>{},fetchFn:async()=>{calls++;throw Object.assign(new Error('private'),{cause:{code:'ENOTFOUND'}});}});
 assert.equal(calls,1);assert.equal(report.status,'partial');assert.equal(report.models[0].reason,'dns');
 const limited=await researchIndependentSources(rows,{approved:[],delayFn:async()=>{},now:()=>100,onPause:async ms=>pauses.push(ms),fetchFn:async()=>({status:503,headers:{get:()=> '172800'}})});
 assert.equal(limited.status,'rate_limited');assert.equal(limited.queries_sent,1);assert.deepEqual(pauses,[2*day]);
});
test('Finna DNS failure is persisted while Library of Congress can still run',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const coverage={missing:1,missing_models:[{brand:'Valtra',model:'A115',missingTractorIds:[id]}]};
 const calls=[];
 const report=await discover(coverage,emptyQueueState(),{now:()=>100,delay:async()=>{},fetchFn:async u=>{calls.push(u.hostname);if(u.hostname==='api.finna.fi')throw Object.assign(new Error('private'),{cause:{code:'EAI_AGAIN'}});return new Response(JSON.stringify({results:[]}),{headers:{'content-type':'application/json'}});}});
 assert.deepEqual(calls,['api.finna.fi','www.loc.gov']);assert.equal(report.report.outcomes[0].reason,'dns');assert.equal(report.report.outcomes[1].disposition,'no_match');
 assert.ok(report.state.cooldowns.some(c=>c.provider==='finna'&&c.until===3600100));
});
