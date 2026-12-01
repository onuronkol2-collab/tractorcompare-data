import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const ids=["pto-comparison-example","pto-speed-example"];
const locales=["de","fr","es","pt-br","zh","hi","ru","ja"];
const scripts={zh:/\p{Script=Han}/u,hi:/\p{Script=Devanagari}/u,ru:/\p{Script=Cyrillic}/u,ja:/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u};
const blobSha=s=>createHash("sha1").update("blob "+Buffer.byteLength(s)+"\0").update(s).digest("hex");
const keys=(x,k)=>assert.deepEqual(Object.keys(x).sort(),[...k].sort());
const labels={workedComparison:{en:"WORKED COMPARISON",tr:"UYGULAMALI KARŞILAŞTIRMA"},workedExampleUpdate:{en:"Worked example update: ",tr:"Örnek güncellemesi: "}};
export function extractExampleSource(component){
 const source={};
 for(const id of ids){
  const anchor='id="'+id+'"',start=component.indexOf(anchor),end=component.indexOf("</section>",start);
  assert.ok(start>=0&&end>start&&component.indexOf(anchor,start+anchor.length)<0,"Missing or duplicated example "+id);
  const pairs=[...component.slice(start,end).matchAll(/\{tr\?"([^"]+)":"([^"]+)"\}/g)].map(m=>({tr:m[1],en:m[2]}));
  assert.equal(pairs.length,id===ids[0]?7:6);
  assert.deepEqual(pairs[0],labels.workedComparison);
  source[id]={heading:pairs[1],paragraphs:pairs.slice(2,5),links:pairs.slice(5)};
 }
 for(const l of Object.values(labels))assert.ok(component.includes(l.en)&&component.includes(l.tr),"Missing source label");
 return source;
}
// Compare occurrences, not sets. A duplicate, substituted unit or invented
// numeric result cannot be disguised by retaining one instance of each number.
function numbers(s,locale){
 const grouping=["de","es","pt-br"].includes(locale)?/[. \u00a0\u202f]/:["fr","ru"].includes(locale)?/[ \u00a0\u202f]/:/[, \u00a0\u202f]/;
 return [...s.matchAll(/(?<![0-9])(?:[0-9]{1,3}(?:[,. \u00a0\u202f][0-9]{3})+|[0-9]+)(?:E)?(?![0-9])/g)].map(m=>{
  const value=m[0],separators=[...value.matchAll(/[,. \u00a0\u202f]/g)].map(x=>x[0]);
  assert.ok(separators.every(c=>grouping.test(c)),locale+" ambiguous numeric separator");
  return value.replace(/[,. \u00a0\u202f]/g,"");
 }).sort();
}
function validateText(source,value,locale,label){
 assert.ok(typeof value==="string"&&value.trim()&&value!==source,locale+" "+label);
 assert.ok(value.length<=Math.max(180,source.length*5),locale+" length "+label);
 if(scripts[locale])assert.ok(scripts[locale].test(value),locale+" script "+label);
 assert.deepEqual(numbers(value,locale),numbers(source,"en"),locale+" numeric occurrences "+label);
 // Cyrillic does not participate in JS ASCII word boundaries.
 const kw=locale==="ru"?/кВт/gu:/kW\b/g;
 const targetKw=[...value.matchAll(kw)].length;
 assert.equal(targetKw,[...source.matchAll(/kW\b/g)].length,locale+" kW unit "+label);
 const rpm={de:/U\/min/g,fr:/tr\/min/g,ru:/об\/мин/g}[locale]??/rpm\b/g;
 assert.equal([...value.matchAll(rpm)].length,[...source.matchAll(/rpm\b/g)].length,locale+" rpm unit "+label);
}
export function verifyWorkedExampleDrafts(doc,component){
 assert.equal(doc.version,1);
 assert.equal(doc.state,"supplemental-translation-draft");
 assert.equal(doc.reviewed,false);assert.equal(doc.notForPublication,true);
 assert.equal(doc.sourceComponent,"site/src/components/TractorTechnicalDeepDive.astro");
 assert.equal(doc.sourceComponentBlobSha,blobSha(component));
 const source=extractExampleSource(component);
 assert.deepEqual(doc.source,source);assert.deepEqual(doc.labels,labels);
 keys(doc.translations,locales);
 let paragraphs=0,examples=0,uiLabels=0,linkLabels=0;
 for(const locale of locales){
  const entry=doc.translations[locale];keys(entry,["labels","examples"]);keys(entry.labels,Object.keys(labels));keys(entry.examples,ids);
  for(const key of Object.keys(labels)){validateText(labels[key].en,entry.labels[key],locale,key);uiLabels++;}
  for(const id of ids){
   const e=entry.examples[id],original=source[id];keys(e,["heading","paragraphs","links"]);
   validateText(original.heading.en,e.heading,locale,id+" heading");
   assert.equal(e.paragraphs.length,original.paragraphs.length);
   e.paragraphs.forEach((p,i)=>{validateText(original.paragraphs[i].en,p,locale,id+" paragraph "+i);paragraphs++;});
   assert.equal(e.links.length,original.links.length);
   e.links.forEach((p,i)=>{validateText(original.links[i].en,p,locale,id+" link "+i);linkLabels++;});
   examples++;
  }
 }
 return {locales:locales.length,examples,paragraphs,uiLabels,linkLabels,publicationApproved:false,semanticReviewRequired:true};
}
export function readWorkedExampleDrafts(){
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 return verifyWorkedExampleDrafts(JSON.parse(read("docs/translation-review/technical-guide-worked-examples-draft.json")),read("src/components/TractorTechnicalDeepDive.astro"));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(readWorkedExampleDrafts()));
