/** Candidate-side static evidence. Browser interaction still requires the
 * exact served release and the complete post-publication matrix. */
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr} from "./seo-html-attributes.mjs";
const origin="https://tractorvs.com";
const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
const current="15383bd8-8678-489f-b752-67070dc9756d";
const other=["9f638dfa-335e-43a3-b11c-2bb914558c19","9660dc5e-dfab-49e3-8777-5bab71ad71ab"];
const modelPath="/tractors/steyr-6200-impuls-15383bd8/";
const source="https://cnhi-p-001-delivery.sitecorecontenthub.cloud/api/public/content/7eeca058f2bd4fe6892c36fcb39769a1?v=ebff5e26";
export const IMPULS_PAGE_URLS=locales.map(lang=>origin+(lang==="en"?"":"/"+lang)+modelPath);
const classes=tag=>(attr(tag,"class")||"").split(/\s+/);
export function inspectReviewedImpulsBuiltPage(html,url){
 if(!IMPULS_PAGE_URLS.includes(url))return [];
 const prefix=new URL(url).pathname.slice(0,-modelPath.length),errors=[];
 const {elementTags}=scanHeadTags(html,{document:true,includeElementTags:true});
 let scope=0,sections=0,tableBody=0,rows=0,cells=0,sourceLinks=0,heads=0,currentHead=0,main=0;
 let power=false,decision=false;
 const pairs=[];
 for(const token of elementTags){
  const {name,closing,tag}=token;
  if(name==="main")main=closing?Math.max(0,main-1):main+1;
  if(name==="section"){
   if(closing){if(scope)scope--;continue;}
   if(scope)scope++;
   else if(main&&classes(tag).includes("reviewed-family")&&attr(tag,"aria-labelledby")==="reviewed-family-heading"){scope=1;sections++;}
  }
  if(!scope||closing&&name!=="tbody")continue;
  if(name==="tbody"){tableBody=closing?Math.max(0,tableBody-1):tableBody+1;continue;}
  if(tableBody&&name==="tr")rows++;
  if(tableBody&&name==="td")cells++;
  if(classes(tag).includes("family-current-power"))power=true;
  if(classes(tag).includes("family-decision"))decision=true;
  if(name!=="a")continue;
  const href=attr(tag,"href")||"";
  if(tableBody&&href===source)sourceLinks++;
  if(/^\/(?:[a-z-]+\/)?tractors\/steyr-(?:6170|6180|6200)-impuls-[0-9a-f]{8}\/$/.test(href)){
   if(href.startsWith(prefix+"/tractors/"))heads++;
   if(href===prefix+modelPath&&attr(tag,"aria-current")==="page")currentHead++;
  }
  if(attr(tag,"rel")==="nofollow"&&href.startsWith(prefix+"/compare/?")){
   try{
    const u=new URL(href.replace(/&amp;/g,"&"),origin);
    if(u.origin===origin&&u.pathname===prefix+"/compare/"&&!u.hash&&u.searchParams.size===2&&
       u.searchParams.getAll("left").length===1&&u.searchParams.get("left")===current&&
       u.searchParams.getAll("right").length===1&&other.includes(u.searchParams.get("right")))pairs.push(u.searchParams.get("right"));
   }catch{}
  }
 }
 if(sections!==1||scope!==0)errors.push("impuls-family-section");
 if(rows!==8||cells!==24||sourceLinks!==24)errors.push("impuls-family-table-evidence");
 if(heads!==3||currentHead!==1)errors.push("impuls-family-current-model");
 if(!power||!decision)errors.push("impuls-family-guidance");
 if(pairs.length!==2||new Set(pairs).size!==2)errors.push("impuls-family-pair-links");
 return errors;
}
export function inspectReviewedImpulsInventory(pages){
 return IMPULS_PAGE_URLS.filter(url=>!pages.has(url)).map(url=>"impuls-family-page-missing: "+url);
}
