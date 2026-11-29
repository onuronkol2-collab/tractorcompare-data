import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const paths=["site/scripts/contextual-discovery-v87.mjs","site/scripts/growth-priority-v93.mjs","site/scripts/report-contextual-discovery-v87.mjs","site/tests/contextual-discovery-v87.test.mjs","site/tests/growth-priority-v93.test.mjs","site/tests/contextual-seo-ci-contract.test.mjs"];
test('SEO diagnostic changes run mandatory browser and sitemap PR workflows',()=>{
 for(const file of ['.github/workflows/playwright-accessibility.yml','.github/workflows/tractorvs-sitemap-history.yml']){
  const text=read(file),pr=text.split('  pull_request:\n    paths:\n')[1]?.split(/\n  [a-z_]+:/)[0]?.split(/\n\S/)[0];
  assert.ok(pr,file);
  for(const path of paths)assert.ok(pr.includes('      - "'+path+'"'),file+': '+path);
 }
});
test('actual production build precedes the contextual report and evidence upload',()=>{
 const text=read('.github/workflows/tractorvs-production-release-check.yml');
 const build=text.indexOf('npm run build:production'),report=text.indexOf('node scripts/report-contextual-discovery-v87.mjs dist'),upload=text.indexOf('name: contextual-discovery-production');
 assert.ok(build>=0&&build<report&&report<upload);
 assert.ok(text.includes('report.complete!==true&&report.reviewCandidates!==null'));
});
