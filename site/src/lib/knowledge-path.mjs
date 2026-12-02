import {normalizeModelSearch} from "./farm-model-search.mjs";
import {compactModelCode,matchesModelCode} from "./model-code-search.mjs";
import {hindiBrandQuery} from "./hindi-brand-search.mjs";
const safeSlug=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=160;
const safeText=(s,max)=>typeof s==="string"&&s.trim()&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s)?s.trim():null;
const normalize=s=>s.normalize("NFKC").toLocaleLowerCase("en").normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu,"$1").normalize("NFC").replaceAll("ı","i").replace(/[^\p{L}\p{N}\p{M}]+/gu," ").trim();
const PAGE_SIZE=20;
const keys=new WeakMap();
function searchKeys(r){
 const old=keys.get(r);
 if(old&&old.raw.every((v,i)=>v===[r.label,r.slug,r.brand,r.model,r.marketSearch][i]))return old;
 const brand=normalizeModelSearch(r.brand),model=normalizeModelSearch(r.model);
 const key={raw:[r.label,r.slug,r.brand,r.model,r.marketSearch],label:normalize(r.label),slug:normalize(r.slug),brand,model,modelCode:compactModelCode(model),target:normalize([r.label,r.marketSearch||""].join(" "))};
 keys.set(r,key);return key;
}
export function knowledgeIndex(rows){
 const used=new Set(),out=[];
 for(const r of rows){
  if(!r||!safeSlug(r.slug)||used.has(r.slug)||!safeText(r.label,500)||!Number.isInteger(r.count)||r.count<1||r.count>100)continue;
  const brand=safeText(r.brand,160),model=safeText(r.model,160),marketSearch=safeText(r.marketSearch,1200);
  const sources=r.sources,validSources=sources&&Number.isSafeInteger(sources.manufacturer)&&sources.manufacturer>=0&&Number.isSafeInteger(sources.independent)&&sources.independent>=0&&sources.manufacturer+sources.independent===r.count;
  used.add(r.slug);out.push({slug:r.slug,label:r.label.trim(),count:r.count,...(brand&&model?{brand,model}:{}),...(marketSearch?{marketSearch}:{}),...(validSources?{sources:{manufacturer:sources.manufacturer,independent:sources.independent}}:{})});
 }
 return out.sort((a,b)=>a.label.localeCompare(b.label,"en")||a.slug.localeCompare(b.slug));
}
/** Search-only model-code and reviewed market aliases never alter public identity.
 * Only rows with actual reviewed answers enter the index; no result is generated. */
export function findKnowledge(rows,query,page=1,source=""){
 const empty=state=>({state,count:0,rows:[],page:1,pages:0});
 if(typeof query!=="string"||query.length>160||!["","manufacturer","independent"].includes(source))return empty("minimum");
 const q=normalize(query),browse=source!==""&&query.trim()==="";if(!browse&&Array.from(q).length<2)return empty("minimum");
 const terms=q.split(" "),codeQuery=normalizeModelSearch(query),hits=[];
 for(const r of rows){
  if(source&&!(r.sources?.[source]>0))continue;
  if(browse){hits.push({r,rank:0});continue}
  const k=searchKeys(r),literal=terms.every(t=>k.target.includes(t)||k.slug.includes(t));
  const code=matchesModelCode(codeQuery,k.brand,k.modelCode);
  const native=!literal&&!code?hindiBrandQuery(codeQuery,k.brand):null;
  const nativeMatch=native!==null&&(normalize(native).split(" ").every(t=>k.target.includes(t)||k.slug.includes(t))||matchesModelCode(native,k.brand,k.modelCode));
  if(!literal&&!code&&!nativeMatch)continue;
  const rank=literal?(k.slug===q?0:k.brand&&k.model&&normalize(k.brand+" "+k.model)===q?1:k.model&&normalize(k.model)===q?2:k.label.startsWith(q)?3:4):code?5:6;
  hits.push({r,rank});
 }
 hits.sort((a,b)=>a.rank-b.rank||a.r.label.localeCompare(b.r.label,"en")||a.r.slug.localeCompare(b.r.slug));
 if(!hits.length)return empty("empty");
 const pages=Math.ceil(hits.length/PAGE_SIZE),selected=Math.max(1,Math.min(pages,Number.isSafeInteger(page)?page:1));
 return {state:"results",count:hits.length,rows:hits.slice((selected-1)*PAGE_SIZE,selected*PAGE_SIZE).map(x=>x.r),page:selected,pages};
}
