/** Read-only diagnostic: exact URL join of observed GSC page rows and V87 graph.
 * No network, writes, ranking promises or inferred zero-impression pages. */
const ORIGIN='https://tractorvs.com';
const locales=new Set(['tr','de','fr','es','pt-br','ru','zh','hi','ja']);
function canonical(raw){
 if(typeof raw!=='string')throw new TypeError('Missing page URL');
 const u=new URL(raw);
 if(u.origin!==ORIGIN||u.username||u.password||u.search||u.hash||u.href!==raw||!u.pathname.endsWith('/'))throw new Error('Noncanonical page URL');
 return raw;
}
function context(url){const parts=new URL(url).pathname.split('/').filter(Boolean);const locale=locales.has(parts[0])?parts.shift():'en';return {locale,section:parts[0]||'home'};}
export function growthPriority(snapshot,graph=null,{minImpressions=15}={}){
 if(!Number.isInteger(minImpressions)||minImpressions<1)throw new Error('Invalid threshold');
 if(!snapshot||snapshot.property!=='sc-domain:tractorvs.com'||snapshot.dimension!=='page'||snapshot.searchType!=='web'||!Array.isArray(snapshot.rows))throw new Error('Expected GSC web page snapshot');
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!validDate(snapshot.startDate)||!validDate(snapshot.endDate)||snapshot.startDate>snapshot.endDate)throw new Error('Invalid snapshot dates');
 const fullGraph=graph?.complete===true&&Array.isArray(graph.reviewCandidates)&&Array.isArray(graph.unassessedPages)&&graph.unassessedPages.length===0;
 const weak=new Map();
 if(fullGraph)for(const row of graph.reviewCandidates){const url=canonical(row.url);if(weak.has(url))throw new Error('Duplicate graph page');weak.set(url,row);}
 const seen=new Set(),review=[];
 for(const row of snapshot.rows){
  const url=canonical(row.url);
  if(seen.has(url))throw new Error('Duplicate GSC page row');seen.add(url);
  const {clicks,impressions,position}=row;
  if(!Number.isInteger(clicks)||!Number.isInteger(impressions)||clicks<0||impressions<clicks||!Number.isFinite(position)||position<1)throw new Error('Invalid GSC metrics');
  if(impressions<minImpressions||clicks!==0)continue;
  const link=weak.get(url);
  const searchReview=position<=15?'snippet-and-intent-review':position<=30?'content-and-discovery-review':'intent-and-coverage-research';
  review.push({url,...context(url),impressions,clicks,position,searchReview,
   // An absent candidate might be outside the build inventory; never treat absence as healthy.
   contextualReview:link?'observed-weak-link-candidate':'not-established',
   contextualEvidence:link?{observedContextIncoming:link.observedContextIncoming,sameLocaleDepth:link.sameLocaleDepth,mainOnlyDepth:link.mainOnlyDepth}:null,
   action:link?'Inspect existing contextual links and search intent before edits':'Inspect exact search intent, page identity, visible evidence and snippet before edits'});
 }
 review.sort((a,b)=>Number(b.contextualReview==='observed-weak-link-candidate')-Number(a.contextualReview==='observed-weak-link-candidate')||Number(a.position>15)-Number(b.position>15)||b.impressions-a.impressions||a.url.localeCompare(b.url,'en'));
 return {property:snapshot.property,startDate:snapshot.startDate,endDate:snapshot.endDate,observedRows:seen.size,
  selection:snapshot.selection??'unspecified',minImpressions,completeGraphEvidence:fullGraph,review,
  interpretation:'Review queue only. Position is an impression-weighted average, not a rank guarantee. Page language is not country. No projected gains, cannibalization or missing-page claim. A zero-click short window may reflect small samples.'};
}
