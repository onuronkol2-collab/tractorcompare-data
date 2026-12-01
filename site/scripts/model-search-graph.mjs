/** Check the generated public model graph against actual SSR evidence.
 * Structural contract only: no claim of rich-result eligibility, visible CSS,
 * manufacturer truth, crawling, indexing or AI citations. Never execute scripts. */
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr} from "./seo-html-attributes.mjs";
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const nonempty=v=>typeof v==="string"&&v.trim().length>0;
const types=v=>Array.isArray(v)?v:[v];
const hasType=(v,t)=>object(v)&&types(v["@type"]).includes(t);
const ref=(v,id)=>object(v)&&v["@id"]===id;
const forbidden=new Set(["Product","ProductModel","ProductGroup","IndividualProduct","Vehicle","Car","Offer","AggregateOffer","Review","AggregateRating"]);
const typeName=v=>typeof v==="string"?v.replace(/^https?:\/\/schema\.org\/|^schema:/,""):"";
function httpsUrl(value){
 if(!nonempty(value))return null;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}
}
const decode=v=>v.replace(/&(?:amp|quot|apos|lt|gt|#(?:x[0-9a-f]+|[0-9]+));/gi,token=>{
 const key=token.slice(1,-1).toLowerCase(),named={amp:"&",quot:'"',apos:"'",lt:"<",gt:">"};
 if(Object.hasOwn(named,key))return named[key];
 try{return String.fromCodePoint(key.startsWith("#x")?parseInt(key.slice(2),16):parseInt(key.slice(1),10));}catch{return token;}
});
export function inspectModelSearchGraph(html,url,language,parsed){
 const errors=new Set(),add=e=>errors.add(e);
 const u=new URL(url),route=/^(\/(?:tr|zh|hi|pt-br|fr|de|ru|ja|es))?\/tractors\/([a-z0-9-]+)\/$/.exec(u.pathname);
 if(!route||u.search||u.hash||u.href!==url)throw Error("Expected canonical model URL");
 const scan=parsed??scanHeadTags(html,{document:true}),nodes=[];
 if(scan.headCount!==1)add("model-head-count");
 if(scan.mainCount!==1)add("model-main-count");
 for(const raw of scan.headJsonLd){
  let data;
  try{data=JSON.parse(raw);}catch{add("model-jsonld-parse");continue;}
  if(!object(data)||data["@context"]!=="https://schema.org"||!Array.isArray(data["@graph"])||!data["@graph"].every(object)){
   add("model-jsonld-shape");continue;
  }
  nodes.push(...data["@graph"]);
 }
 const one=t=>{const matches=nodes.filter(n=>hasType(n,t));if(matches.length!==1)add("model-graph-"+t.toLowerCase()+"-count");return matches.length===1?matches[0]:null;};
 const page=one("WebPage"),subject=one("Thing"),crumb=one("BreadcrumbList");
 // Traverse nested nodes and arrays as well as top-level graph entries.
 const stack=[...nodes],ids=new Set();
 let visited=0;
 for(const n of nodes)if(n["@id"]!==undefined){
  if(!nonempty(n["@id"])||ids.has(n["@id"]))add("model-graph-duplicate-id");
  ids.add(n["@id"]);
 }
 while(stack.length){
  const n=stack.pop();
  if(!n||typeof n!=="object")continue;
  if(++visited>10000){add("model-graph-too-complex");break;}
  if(types(n["@type"]).some(t=>forbidden.has(typeName(t))))add("model-graph-commercial-type");
  for(const v of Object.values(n))if(v&&typeof v==="object")stack.push(v);
 }
 const pageId=url+"#webpage",subjectId=url+"#tractor",crumbId=url+"#breadcrumbs",photoId=url+"#photo";
 if(page&&(page.url!==url||page["@id"]!==pageId||page.inLanguage!==language||!nonempty(page.name)||!nonempty(page.description)))add("model-webpage-identity");
 if(page&&(!ref(page.mainEntity,subjectId)||!ref(page.about,subjectId)||!ref(page.breadcrumb,crumbId)))add("model-webpage-relations");
 if(subject&&(subject.url!==url||subject["@id"]!==subjectId||!nonempty(subject.identifier)||!nonempty(subject.name)||!nonempty(subject.description)||!ref(subject.mainEntityOfPage,pageId)))add("model-subject-identity");
 if(subject&&["offers","review","aggregateRating","additionalProperty","manufacturer"].some(k=>Object.hasOwn(subject,k)))add("model-subject-commercial-properties");
 const roots=[u.origin+(route[1]||"")+"/",u.origin+(route[1]||"")+"/tractors/",url];
 if(crumb){
  const items=crumb.itemListElement;
  if(crumb["@id"]!==crumbId||!Array.isArray(items)||items.length!==3||
   items.some((item,i)=>!hasType(item,"ListItem")||item.position!==i+1||item.item!==roots[i]||!nonempty(item.name)))add("model-breadcrumb-path");
 }
 // Same reviewed source URLs must exist in both graph citation collections
 // and in real main-document anchors. An external link is not an endorsement.
 const anchors=new Set(scan.mainAnchors.map(t=>attr(t,"href")).filter(nonempty).map(v=>httpsUrl(decode(v))).filter(Boolean));
 const readUrls=(raw,works)=>{
  if(raw===undefined)return [];
  if(!Array.isArray(raw)||raw.length===0){add("model-source-list-shape");return [];}
  const out=[];
  for(const v of raw){
   const href=httpsUrl(works?(hasType(v,"CreativeWork")?v.url:null):v);
   if(!href||href!== (works?v?.url:v))add("model-source-url");
   else out.push(href);
  }
  if(new Set(out).size!==out.length)add("model-source-duplicate");
  return out;
 };
 const citations=readUrls(page?.citation,false),documents=readUrls(subject?.subjectOf,true);
 if(citations.length!==documents.length||citations.some(h=>!documents.includes(h)))add("model-source-collection-mismatch");
 if(citations.some(h=>!anchors.has(h))||documents.some(h=>!anchors.has(h)))add("model-source-not-in-main");
 const photos=nodes.filter(n=>hasType(n,"ImageObject"));
 if(page?.primaryImageOfPage!==undefined||subject?.image!==undefined||photos.length){
  if(photos.length!==1||!ref(page?.primaryImageOfPage,photoId)||!ref(subject?.image,photoId)||photos[0]?.["@id"]!==photoId)add("model-image-relation");
  else if(!httpsUrl(photos[0].contentUrl)||!httpsUrl(photos[0].thumbnailUrl)||!nonempty(photos[0].creditText)||!httpsUrl(photos[0].license)||!httpsUrl(photos[0].acquireLicensePage))add("model-image-provenance");
 }
 return {errors:[...errors],slug:route[2],identifier:nonempty(subject?.identifier)?subject.identifier:null,sourceCount:citations.length,entityType:subject?.["@type"]??null};
}
export function modelIdentityRegistry(){
 const bySlug=new Map(),byId=new Map();
 return {observe({slug,identifier}){
  if(!nonempty(slug)||!nonempty(identifier))return ["model-identifier-missing"];
  const errors=[];
  if(bySlug.has(slug)&&bySlug.get(slug)!==identifier)errors.push("model-identifier-locale-mismatch");
  if(byId.has(identifier)&&byId.get(identifier)!==slug)errors.push("model-identifier-shared-by-slugs");
  if(!errors.length){bySlug.set(slug,identifier);byId.set(identifier,slug);}
  return errors;
 }};
}
