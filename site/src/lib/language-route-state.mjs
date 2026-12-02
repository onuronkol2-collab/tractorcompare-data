/** Route-specific visitor state only. No storage, requests, or authentication forwarding.
 * Adapted from the V30 archive to the current V95 routes. */
import {singleQueryValue,isPublicQueryText} from "./public-query-state.mjs";
const localePrefix=/^\/(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)(?=\/|$)/;
export function plainLocalePath(path){
 if(typeof path!=="string"||!path.startsWith("/")||path.startsWith("//")||/[?#\\]/.test(path))return null;
 return path.replace(localePrefix,"")||"/";
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const oneOf=(...values)=>value=>values.includes(value);
const text=limit=>value=>isPublicQueryText(value,limit);
const country=oneOf("TR","IN","CN","US","BR","FR","DE","RU","JP","CA","ES");
const policies=new Map([
 ["/explore/",{q:text(100)}],
 ["/tractors/",{q:text(100),brand:text(200),power:oneOf("up50","p51","p101","over150"),year:oneOf("recent","older"),market:country,sort:oneOf("brand","newest","powerAsc","powerDesc"),country}],
 ["/compare/",{left:value=>uuid.test(value),right:value=>uuid.test(value),view:oneOf("shared","different")}],
 ["/forum/",{model:value=>uuid.test(value),tractor:value=>uuid.test(value),category:oneOf("all","questions","maintenance","reviews","news","comparison","general"),view:oneOf("latest","popular","unanswered","following","saved","unread","events")}]
]);
const homeAnchors=new Set(["#platform","#data","#approach"]);
const advisorAnchors=new Set(["#farm-advisor-form","#advisor-land-title","#advisor-equipment-title","#advisor-more-title"]);
const forumAnchors=new Set(["#forum-compose","#forum-register-heading","#forum-signin","#forum-members"]);
// Fixed, public section targets only. Never transfer form values, record IDs,
// personal search history, authentication or serialized field scenarios.
const articlesAnchors=new Set(["#rehberler","#incelemeler","#editorial-guide-title","#editorial-review-title","#editorial-intent-heading","#editorial-practical-heading","#editorial-trust-heading","#knowledge-path","#learning-path","#catalog-atlas","#atlas-market","#atlas-year","#atlas-engine","#atlas-brands","#model-citation-heading","#technical-source-network","#service-notes","#test-references","#farm-request"]);
const fieldLabAnchors=new Set(["#field-tools","#field-log","#machinery","#machine-context","#farm-planner","#farm-overview","#farm-calendar","#farm-accounts","#farm-backup","#passport"]);
const modelAnchors=new Set(["#model-answers-heading","#model-source-index-title","#model-forum-heading"]);
const calculatorAnchors=new Set(["#farm-cost-form","#farm-scenarios","#farm-service","#farm-finance","#farm-ownership-plan","#farm-ownership-alternatives","#farm-field-plan","#farm-units","#farm-equipment","#farm-used","#farm-journal",
 "#farm-estimates","#price-observations","#farm-partial-budget","#field-capacity-reference",
 "#equipment-reference","#purchase-review","#purchase-quote-comparison","#estimate-irrigation","#estimate-pricing","#estimate-energy","#estimate-emissions"]);
export function languageRouteSuffix(path,search="",hash=""){
 const plain=plainLocalePath(path);
 if(plain===null)return "";
 const input=new URLSearchParams(typeof search==="string"?search:"");
 const output=new URLSearchParams();
 const policy=policies.get(plain);
 if(policy)for(const [key,validate] of Object.entries(policy)){
  const value=singleQueryValue(input,key,validate);
  if(value)output.set(key,value);
 }
 const calculator=plain==="/guides/farm-cost-calculator/"&&(calculatorAnchors.has(hash)||/^#farm-equipment--[a-z0-9-]{1,160}$/.test(hash));
 const publicSection=(plain==="/guides/choosing-a-tractor/"&&hash==="#guide-buyer-journey")||(plain==="/guides/tractor-technical-terms/"&&hash==="#traktor-parcalari")||(plain==="/articles/"&&articlesAnchors.has(hash))||(plain==="/field-lab/"&&fieldLabAnchors.has(hash))||(/^\/tractors\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(plain)&&plain.length<=172&&modelAnchors.has(hash));
 const finder=plain==="/explore/"&&["#finder-models","#finder-work","#finder-learn"].includes(hash);
 const fuel=plain==="/fuel-decision/"&&["#fuel-inputs","#fuel-result","#fuel-log"].includes(hash);
 const anchor=(finder||fuel||calculator||publicSection||hash==="#main"||(plain==="/"&&homeAnchors.has(hash))||(plain==="/forum/"&&forumAnchors.has(hash))||(plain==="/farm-advisor/"&&advisorAnchors.has(hash)))?hash:"";
 const query=output.toString();
 return (query?"?"+query:"")+anchor;
}
export function translatedLanguageHref(href,currentHref){
 let current,destination;
 try{current=new URL(currentHref);destination=new URL(href,current);}catch{return null;}
 if(!["http:","https:"].includes(current.protocol)||!["http:","https:"].includes(destination.protocol)||destination.origin!==current.origin||destination.username||destination.password)return null;
 const source=plainLocalePath(current.pathname),target=plainLocalePath(destination.pathname);
 if(source===null||source!==target)return null;
 return destination.pathname+languageRouteSuffix(current.pathname,current.search,current.hash);
}
export function isComposingNavigation(event){return Boolean(event?.isComposing||event?.keyCode===229);}
