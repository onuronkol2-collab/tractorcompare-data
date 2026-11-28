import test from 'node:test';
import assert from 'node:assert/strict';
import {observeContextualPage,contextualDiscoveryReport,extractMainAnchors} from '../scripts/contextual-discovery-v87.mjs';
const O='https://tractorvs.com',home=O+'/',catalog=O+'/tractors/',model=O+'/tractors/a/',tr=O+'/tr/',trModel=O+'/tr/tractors/a/';
const pages=new Set([home,catalog,model,tr,trModel]);
const a=u=>`<a href="${u}">link</a>`;
const doc=(main,header='')=>`<html><head></head><body><header>${header}</header><main id="main">${main}</main></body></html>`;
test('header and locale switches do not count as same-locale contextual inbound',()=>{
 const o=new Map([[home,doc(a(catalog)+a(tr),a(model))],[catalog,doc('')],[model,doc('')],[tr,doc(a(trModel))],[trModel,doc('')]].map(([url,html])=>[url,observeContextualPage(html,url,pages)]));
 const r=contextualDiscoveryReport(pages,o);assert.equal(r.complete,true);
 assert.equal(r.reviewCandidates.find(x=>x.url===model).observedContextIncoming,0);
 assert.equal(r.reviewCandidates.find(x=>x.url===model).sameLocaleDepth,1);
 assert.ok(!r.reviewCandidates.some(x=>x.url===trModel));
});
test('partial observations never assert weak or orphan pages',()=>{
 const r=contextualDiscoveryReport(pages,new Map([[home,observeContextualPage(doc(a(catalog)),home,pages)]]));
 assert.equal(r.complete,false);assert.equal(r.reviewCandidates,null);assert.equal(r.perLocale[0].weakPages,null);
});
test('fake main in scripts and templates is ignored; actual duplicate main is unassessed',()=>{
 const html='<script>"<main id=main>"</script><template><main id="main"></main></template>'+doc(a(catalog));
 assert.deepEqual(extractMainAnchors(html,home,pages).targets,[catalog]);
 assert.equal(extractMainAnchors(doc('')+doc(''),home,pages).complete,false);
});
test('canonical fragments count once, query and nofollow do not count',()=>{
 const html=doc(a(catalog+'#one')+a(catalog+'#two')+a(model+'?x=1')+`<a rel="nofollow" href="${model}">x</a>`);
 assert.deepEqual(extractMainAnchors(html,home,pages).targets,[catalog]);
});
test('base and missing main are unassessed, not silently counted',()=>{
 assert.equal(extractMainAnchors('<base href="/tr/">'+doc(a(catalog)),home,pages).complete,false);
 assert.equal(extractMainAnchors('<body>'+a(model)+'</body>',home,pages).complete,false);
});
