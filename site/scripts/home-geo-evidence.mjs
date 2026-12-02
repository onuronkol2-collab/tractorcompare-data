import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr,googleIndexingBlockedByMeta} from "./seo-html-attributes.mjs";
import {PUBLIC_LOCALE_TAGS,inspectLocaleAnnotations} from "./verify-published-site-inventory.mjs";
import {PUBLIC_ORIGIN} from "../src/lib/public-indexing-policy.mjs";

export function inspectHomeIdentityNodes(nodes,url,locale){
 const errors=[],root=PUBLIC_ORIGIN+"/";
 const one=type=>{
  const found=nodes.filter(n=>n?.["@type"]===type);
  if(found.length!==1)errors.push("home-"+type+"-count");
  return found[0];
 };
 const org=one("Organization"),site=one("WebSite"),page=one("WebPage");
 if(org&&(org["@id"]!==root+"#organization"||org.name!=="TractorVS"||org.url!==root||org.logo!==root+"images/tractorvs-organization-logo.svg"))errors.push("home-publisher-identity");
 if(site&&(site["@id"]!==root+"#website"||site.name!=="TractorVS"||site.url!==root||site.publisher?.["@id"]!==root+"#organization"))errors.push("home-website-identity");
 if(page&&(page["@id"]!==url+"#webpage"||page.url!==url||page.inLanguage!==PUBLIC_LOCALE_TAGS[locale]||page.isPartOf?.["@id"]!==root+"#website"||page.about?.["@id"]!==root+"#organization"))errors.push("home-webpage-identity");
 const hasSearchAction=v=>Boolean(v&&typeof v==="object"&&(v["@type"]==="SearchAction"||Array.isArray(v["@type"])&&v["@type"].includes("SearchAction")||Object.values(v).some(hasSearchAction)));
 if(nodes.some(hasSearchAction))errors.push("deprecated-search-action");
 return errors;
}
export function inspectHomeGeoMarkup(html,locale,indexable){
 const scan=scanHeadTags(html,{document:true,includeElementTags:true});
 const errors=[];
 const root=PUBLIC_ORIGIN+"/",url=root+(locale==="en"?"":locale+"/");
 if(scan.headCount!==1||scan.htmlTags.length!==1||attr(scan.htmlTags[0],"lang")!==PUBLIC_LOCALE_TAGS[locale])errors.push("home-document-language");
 const annotations=inspectLocaleAnnotations(scan.headLinks);
 errors.push(...annotations.errors);
 const robots=scan.headMetas.filter(tag=>(attr(tag,"name")||"").trim().toLowerCase()==="robots");
 const directives=(attr(robots[0]||"","content")||"").toLowerCase().split(/[\s,]+/);
 if(robots.length!==1)errors.push("home-robots-count");
 const scripts=scan.elementTags.filter(t=>!t.closing&&t.name==="script"&&(attr(t.tag,"type")||"").trim().toLowerCase()==="application/ld+json");
 if(!indexable){
  if(!directives.includes("noindex")||!directives.includes("nofollow"))errors.push("preview-noindex-nofollow");
  if(annotations.canonical.length||annotations.alternates.size)errors.push("preview-search-annotations");
  if(scan.headLinks.some(tag=>(attr(tag,"rel")||"").toLowerCase().split(/\s+/).includes("sitemap")))errors.push("preview-sitemap-link");
  if(scripts.length)errors.push("preview-jsonld");
  return errors;
 }
 if(!["index","follow","max-image-preview:large"].every(x=>directives.includes(x))||googleIndexingBlockedByMeta(scan.metas))errors.push("home-indexability");
 if(annotations.canonical.length!==1||annotations.canonical[0]!==url)errors.push("home-canonical");
 for(const [lang,tag] of Object.entries(PUBLIC_LOCALE_TAGS))
  if(annotations.alternates.get(tag.toLowerCase())!==root+(lang==="en"?"":lang+"/"))errors.push("home-hreflang-"+lang);
 if(annotations.alternates.get("x-default")!==root)errors.push("home-x-default");
 if(scripts.length!==scan.headJsonLd.length)errors.push("home-jsonld-location");
 const nodes=[];
 for(const raw of scan.headJsonLd){
  try{
   const value=JSON.parse(raw),entries=value["@graph"]??[value];
   if(value["@context"]!=="https://schema.org"||!Array.isArray(entries)||entries.some(n=>!n||typeof n!=="object"||Array.isArray(n)))throw Error();
   nodes.push(...entries);
  }catch{errors.push("home-jsonld-parse");}
 }
 return [...errors,...inspectHomeIdentityNodes(nodes,url,locale)];
}
export function inspectGeoCrawlerPolicy(robots,indexable){
 const errors=[];
 const groups=[];let group=null;
 for(const line of robots.split(/\r?\n/)){
  const field=/^\s*(User-agent|Allow|Disallow|Sitemap)\s*:\s*(.*?)\s*$/i.exec(line.split("#")[0]);
  if(!field)continue;
  const key=field[1].toLowerCase(),value=field[2];
  if(key==="user-agent"){
   if(!group||group.rules.length){group={agents:[],rules:[]};groups.push(group);}
   group.agents.push(value.toLowerCase());
  }else if(key!=="sitemap"&&group)group.rules.push([key,value]);
 }
 const maps=robots.split(/\r?\n/).filter(s=>/^\s*Sitemap:/i.test(s));
 const rootRules=agent=>groups.filter(g=>g.agents.includes(agent)).flatMap(g=>g.rules).filter(([,value])=>value==="/");
 if(indexable){
  for(const agent of ["*","oai-searchbot","claude-searchbot","perplexitybot"]){
   const rules=rootRules(agent);
   if(!rules.some(([k])=>k==="allow")||rules.some(([k])=>k==="disallow"))errors.push("crawler-policy-"+agent);
  }
  if(!maps.some(s=>s.trim()==="Sitemap: "+PUBLIC_ORIGIN+"/sitemap-index.xml"))errors.push("crawler-master-sitemap");
 }else{
  const rules=rootRules("*");
  if(!rules.some(([k])=>k==="disallow")||groups.some(g=>g.rules.some(([k])=>k==="allow"))||maps.length)errors.push("preview-crawler-policy");
 }
 return errors;
}
