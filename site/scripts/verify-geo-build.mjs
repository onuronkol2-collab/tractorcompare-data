import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {verifyCrawlerGuide} from "./verify-crawler-guide.mjs";
import {existsSync,readdirSync} from "node:fs";
import {inspectHomeGeoMarkup,inspectGeoCrawlerPolicy} from "./home-geo-evidence.mjs";
import {PUBLIC_LOCALE_TAGS} from "./verify-published-site-inventory.mjs";
const mode=process.argv[2];
assert.ok(mode==="indexable"||mode==="noindex");
const root=process.argv[3]||"site/dist";
const get=p=>readFileSync(join(root,p),"utf8");
verifyCrawlerGuide("site/public/llms.txt",join(root,"llms.txt"));
for(const locale of Object.keys(PUBLIC_LOCALE_TAGS)){
 const file=locale==="en"?"index.html":locale+"/index.html";
 assert.deepEqual(inspectHomeGeoMarkup(get(file),locale,mode==="indexable"),[],file+" GEO contract");
}
assert.deepEqual(inspectGeoCrawlerPolicy(get("robots.txt"),mode==="indexable"),[],"robots GEO contract");
if(mode==="noindex"){
 assert.ok(!existsSync(join(root,"sitemap-index.xml"))&&!readdirSync(root).some(n=>/^sitemap-\d+\.xml$/.test(n)),"Preview emitted indexable sitemap");
 for(const filename of ["forum-sitemap.xml","image-sitemap.xml"]){
  if(existsSync(join(root,filename)))assert.doesNotMatch(get(filename),/<loc\b/i,"Preview sitemap emitted public URLs");
 }
}
const template=readFileSync("site/src/components/TractorDetail.astro","utf8");
assert.match(template,/modelEvidenceAnswers\(safeEvidenceTractor,lang\)/);
assert.match(template,/specifications:tractor\.specifications\.filter\(spec=>!isUnresolvedComparisonSpec\(tractor,spec\)\)/);
assert.match(template,/model-answer-card/);
const modelLogic=readFileSync("site/src/lib/model-evidence-answers.ts","utf8");
assert.match(modelLogic,/spec\.verified_at/);
assert.match(modelLogic,/spec\.evidence_text/);
console.log("TractorVS GEO verified: optional AI navigation, public crawler policy, publisher identity, source-first model answers ("+mode+")");
