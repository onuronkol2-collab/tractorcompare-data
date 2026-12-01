import {marketSearchText} from './market-search.ts';
import {normalizeModelSearch} from './farm-model-search.mjs';
import {compactModelCode,matchesModelCode} from './model-code-search.mjs';
import {hindiBrandQuery} from './hindi-brand-search.mjs';

/** Precompute immutable search keys for published model choices only. No aliases
 * enter catalogue identity, source matching, prices, URLs or comparison joins. */
export function prepareComparisonSearch(models){
 return models.map((model,index)=>{
  const brand=normalizeModelSearch(model.brand),code=compactModelCode(normalizeModelSearch(model.modelName));
  return {model,index,brand,code,name:normalizeModelSearch(model.title),target:normalizeModelSearch([model.title,model.variantFull,model.market,model.rawMarket,marketSearchText(model.rawMarket),model.year].filter(x=>x!=null).join(' '))};
 });
}
export function selectComparisonMatches(index,query,limit=8){
 if(typeof query!=='string'||query.length>100||!Number.isInteger(limit)||limit<1||limit>32)return [];
 const q=normalizeModelSearch(query),terms=q.split(/\s+/u).filter(Boolean),hits=[];
 const compare=(a,b)=>a.rank-b.rank||a.entry.model.title.localeCompare(b.entry.model.title)||a.entry.index-b.entry.index;
 for(const entry of index){
  const literal=terms.every(t=>entry.target.includes(t));
  const compact=!literal&&matchesModelCode(q,entry.brand,entry.code);
  const native=!literal&&!compact?hindiBrandQuery(q,entry.brand):null;
  const nativeMatch=native!==null&&(native.split(/\s+/u).every(t=>entry.target.includes(t))||matchesModelCode(native,entry.brand,entry.code));
  if(!literal&&!compact&&!nativeMatch)continue;
  const rank=nativeMatch?5:compact?4:entry.name===q?0:entry.name.startsWith(q)?1:entry.name.includes(q)?2:3;
  const hit={entry,rank};
  if(hits.length===limit&&compare(hit,hits[hits.length-1])>=0)continue;
  let lo=0,hi=hits.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(compare(hit,hits[mid])<0)hi=mid;else lo=mid+1;}
  hits.splice(lo,0,hit);if(hits.length>limit)hits.pop();
 }
 return hits.map(x=>x.entry);
}
