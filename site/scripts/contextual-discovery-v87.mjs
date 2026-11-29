/** Diagnostic only. No network, database, source edits or publication. */
import {extractCanonicalAnchors} from './production-internal-link-graph.mjs';
import {readOpeningTagAttribute as attr} from './seo-html-attributes.mjs';
const raw=new Set(['script','style','textarea','title','xmp','iframe','noembed','noframes','noscript']);
const langs=['en','tr','zh','hi','pt-br','fr','de','ru','ja','es'];
const origin='https://tractorvs.com';
const localeOf=url=>{const part=new URL(url).pathname.split('/')[1];return langs.includes(part)&&part!=='en'?part:'en';};
const sectionOf=url=>{const u=new URL(url);const seg=u.pathname.split('/').filter(Boolean);if(localeOf(url)!=='en')seg.shift();return seg[0]||'home';};
// Use the same conservative tokenization model as the existing graph reader.
// Only a single real main#main is supported; ambiguous HTML is unassessed.
export function extractMainAnchors(html,source,inventory){
 const all=extractCanonicalAnchors(html,source,inventory);
 if(all.unsupportedBase)return {complete:false,targets:[],reason:'base-url'};
 const tags=/<!--[\s\S]*?(?:-->|$)|<\/?[a-z][\w:-]*(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
 let m,templates=0,start=-1,end=-1,seen=0;
 while((m=tags.exec(html))){
  const tag=m[0];if(tag.startsWith('<!--'))continue;
  const name=tag.match(/^<\/?([\w:-]+)/)?.[1]?.toLowerCase();
  const closing=tag.startsWith('</');
  if(name==='template'){templates+=closing?-1:1;if(templates<0)return {complete:false,targets:[],reason:'template'};continue;}
  if(!closing&&raw.has(name)){
   const re=new RegExp('</'+name+'\\s*>','ig');re.lastIndex=tags.lastIndex;
   if(!re.exec(html))return {complete:false,targets:[],reason:'raw-text'};
   tags.lastIndex=re.lastIndex;continue;
  }
  if(templates||name!=='main')continue;
  if(!closing){seen++;if(seen!==1||attr(tag,'id')!=='main')return {complete:false,targets:[],reason:'ambiguous-main'};start=tags.lastIndex;}
  else {if(start<0||end>=0)return {complete:false,targets:[],reason:'ambiguous-main'};end=m.index;}
 }
 if(templates||seen!==1||end<start||start<0)return {complete:false,targets:[],reason:'missing-main'};
 return {complete:true,targets:extractCanonicalAnchors(html.slice(start,end),source,inventory).targets,reason:null};
}
function distances(root,graph,allowed){
 const d=new Map();if(!allowed.has(root))return d;
 d.set(root,0);const queue=[root];
 for(let i=0;i<queue.length;i++)for(const dest of graph.get(queue[i])??[]){if(!allowed.has(dest)||d.has(dest))continue;d.set(dest,d.get(queue[i])+1);queue.push(dest);}
 return d;
}
export function contextualDiscoveryReport(inventory,observed){
 const complete=inventory.size>0&&observed.size===inventory.size&&[...inventory].every(u=>observed.get(u)?.complete===true);
 const missing=[...inventory].filter(u=>observed.get(u)?.complete!==true).sort();
 const perLocale=[];const priorities=[];
 for(const locale of langs){
  const pages=new Set([...inventory].filter(u=>localeOf(u)===locale));
  const root=origin+(locale==='en'?'/':'/'+locale+'/');
  const full=new Map(),context=new Map(),inbound=new Map([...pages].map(u=>[u,0]));
  for(const source of pages){const entry=observed.get(source);if(!entry?.complete)continue;
   full.set(source,[...new Set(entry.allTargets)].filter(u=>u!==source&&pages.has(u)));
   const edges=[...new Set(entry.mainTargets)].filter(u=>u!==source&&pages.has(u));context.set(source,edges);
   for(const target of edges)inbound.set(target,inbound.get(target)+1);
  }
  const d=distances(root,full,pages),c=distances(root,context,pages);
  const rows=[...pages].filter(u=>u!==root).map(url=>({url,section:sectionOf(url),observedContextIncoming:inbound.get(url),sameLocaleDepth:d.get(url)??null,mainOnlyDepth:c.get(url)??null}));
  // A missing page is not a finding; suppress negative claims on incomplete input.
  const weak=complete&&pages.has(root)?rows.filter(x=>x.observedContextIncoming===0||x.sameLocaleDepth===null||x.sameLocaleDepth>3):null;
  if(weak)priorities.push(...weak.map(x=>({...x,locale})));
  const sections=Object.create(null);for(const row of rows){const s=sections[row.section]??={pages:0,observedContextEdges:0,zeroContextIncoming:complete?0:null};s.pages++;s.observedContextEdges+=row.observedContextIncoming;if(complete&&row.observedContextIncoming===0)s.zeroContextIncoming++;}
  perLocale.push({locale,pages:pages.size,rootPresent:pages.has(root),observedSameLocaleReachable:d.size,observedMainOnlyReachable:c.size,weakPages:weak?.length??null,sections});
 }
 priorities.sort((a,b)=>Number(b.sameLocaleDepth===null)-Number(a.sameLocaleDepth===null)||a.observedContextIncoming-b.observedContextIncoming||(b.sameLocaleDepth??0)-(a.sameLocaleDepth??0)||a.url.localeCompare(b.url,'en'));
 return {complete,inventoryPages:inventory.size,unassessedPages:missing,perLocale,reviewCandidates:complete?priorities:null,interpretation:'Static internal discovery diagnostic, not Google crawl or ranking evidence. Header/footer links excluded from contextual count; main may include local navigation. Threshold >3 is a review heuristic, not a release requirement.'};
}
export function observeContextualPage(html,url,inventory){
 const all=extractCanonicalAnchors(html,url,inventory),main=extractMainAnchors(html,url,inventory);
 return {complete:!all.unsupportedBase&&main.complete,allTargets:all.targets,mainTargets:main.targets,reason:main.reason};
}
