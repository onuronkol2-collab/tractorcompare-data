/**
 * Production SEO audit inventory from the ONE public sitemap index.
 * HTML and approved forum URLs are page inventory; image URLs are references
 * to those pages, not additional crawlable pages. No network/write effects.
 */
const SITE="https://tractorvs.com";
export const SITEMAP_LIMITS=Object.freeze({xmlBytes:52_428_800,entries:50_000,children:30,ledgerHtmlPages:20_000});
/**
 * Real, source-reviewed, already-published EN/TR comparison. Do not require
 * translations in the other eight locales until editorial review is complete.
 */
export const REVIEWED_PAIR_PATHS = Object.freeze([
  "/compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/",
  "/tr/compare/deutz-fahr-5090-d-gs-vs-5100-d-gs/",
]);
/** Check only canonical HTML URLsets from the fetched live sitemap index. */
export function reviewedPairSitemapCoverage(inventory){
 if(!(inventory?.htmlPages instanceof Set))
  throw Error("[TractorVS SEO inventory] Missing parsed HTML sitemap inventory");
 const required=REVIEWED_PAIR_PATHS.map(path=>SITE+path);
 const missing=required.filter(url=>!inventory.htmlPages.has(url));
 return {
  expected:required.length,
  listed:required.length-missing.length,
  missing,
  checked_urls:required,
  source:"fetched_master_index_and_html_children",
 };
}

const LOCALES=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
/** Existing public tools are real localized HTML pages, not image/forum entries. */
export const FARM_TOOL_PATHS=Object.freeze(LOCALES.flatMap(locale=>{
 const prefix=locale==="en"?"":"/"+locale;
 return [prefix+"/farm-advisor/",prefix+"/guides/farm-cost-calculator/"];
}));
export function farmToolSitemapCoverage(inventory){
 if(!(inventory?.htmlPages instanceof Set))
  throw Error("[TractorVS SEO inventory] Missing parsed HTML sitemap inventory");
 const required=FARM_TOOL_PATHS.map(path=>SITE+path);
 const missing=required.filter(url=>!inventory.htmlPages.has(url));
 return {expected:required.length,listed:required.length-missing.length,missing,
  source:"fetched_master_index_and_html_children"};
}

function invalid(msg){throw Error("[TractorVS SEO inventory] "+msg);}
function normalized(raw){
 if(typeof raw!=="string")invalid("Non-string sitemap URL");
 const url=raw.replaceAll("&amp;","&");
 let parsed;
 try{parsed=new URL(url)}catch{invalid("Malformed URL "+url.slice(0,150));}
 if(parsed.origin!==SITE||parsed.search||parsed.hash||parsed.username||parsed.password||
   !/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(parsed.pathname)||parsed.href!==url)
  invalid("Noncanonical/offsite page URL "+url.slice(0,150));
 return url;
}
function entries(xml,tag,{imageAssets,records=false}={}){
 if(typeof xml!=="string")invalid("Missing "+tag+" XML");
 if(Buffer.byteLength(xml,"utf8")>SITEMAP_LIMITS.xmlBytes)invalid("Sitemap exceeds 50 MiB uncompressed limit");
 const root=tag==="sitemap"?"sitemapindex":"urlset";
 // Comments are not entries. Never allow a DTD, entity declaration, CDATA,
 // nested root or incomplete document to create false inventory evidence.
 // Scan comments once, without joining text on either side of a comment.
 // This is evidence parsing, not HTML/XML sanitization for rendering.
 const fragments=[];
 let cursor=0;
 for(;;){
  const start=xml.indexOf("<!--",cursor);
  if(start<0){fragments.push(xml.slice(cursor));break;}
  const end=xml.indexOf("-->",start+4);
  if(end<0||xml.slice(start+4,end).includes("--"))invalid("Unsupported XML declaration or malformed comment");
  fragments.push(xml.slice(cursor,start)," ");
  cursor=end+3;
 }
 const clean=fragments.join("").replace(/^\uFEFF/,"").trim()
   .replace(/^<\?xml\s[^?]*\?>\s*/,"");
 if(/<!|<\?/.test(clean))invalid("Unsupported XML declaration or malformed comment");
 const wrapper=new RegExp("^<"+root+"(?:\\s[^<>]*)?>([\\s\\S]*?)<\\/"+root+"\\s*>$");
 const body=clean.match(wrapper)?.[1];
 if(body===undefined)invalid("Invalid "+root+" root");
 const re=new RegExp("<"+tag+"(?:\\s[^<>]*)?>([\\s\\S]*?)<\\/"+tag+">","g");
 const matches=[...body.matchAll(re)];
 if(matches.length>SITEMAP_LIMITS.entries)invalid("Sitemap exceeds 50,000 entry limit");
 if(body.replace(re,"").trim())invalid("Unexpected or incomplete "+tag+" entry");
 const urls=[];
 for(const [,entry] of matches){
  if(new RegExp("<(?:"+root+"|"+tag+")(?:\\s|>)").test(entry))invalid("Nested sitemap entry");
  // An image:image child contains <image:loc>, not the page <loc>.
  const locs=[...entry.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if(locs.length!==1)invalid("Missing or repeated <loc> in "+tag+" entry");
  if(!/^\s*<loc>[^<]+<\/loc>/.test(entry))invalid("Missing direct leading page <loc>");
  const url=locs[0].replaceAll("&amp;","&");
  if(records){
   const dates=[...entry.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m=>m[1]);
   const lastmodTags=[...entry.matchAll(/<lastmod(?=[\s/>])/g)].length;
   if(lastmodTags!==dates.length||dates.length>1)invalid("Invalid or repeated sitemap lastmod: "+url);
   urls.push({url,lastmod:dates[0]??null});
  }else urls.push(url);
  if(imageAssets){
   const images=[...entry.matchAll(/<image:image(?:\s[^<>]*)?>([\s\S]*?)<\/image:image>/g)];
   if(!images.length||images.length>1000)invalid("Invalid image count for sitemap page");
   const seen=new Set();
   for(const [,block] of images){
    const loc=[...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)];
    if(loc.length!==1)invalid("Missing or repeated image:loc");
    const raw=loc[0][1].replaceAll("&amp;","&");
    let image;try{image=new URL(raw)}catch{invalid("Malformed sitemap image URL");}
    if(image.protocol!=="https:"||image.username||image.password||image.hash||image.href!==raw||seen.has(raw))invalid("Invalid or duplicate sitemap image URL");
    seen.add(raw);
    // External approved forum media is verified separately by the existing image SEO audit.
    if(image.origin===SITE){
     if(image.search||!/^\/[A-Za-z0-9._~/-]+$/.test(image.pathname))invalid("Unsupported first-party image path");
     imageAssets.add(image.pathname);
    }
   }
  }
 }
 return urls;
}
/** Dates are optional; when provided, require a real W3C date or complete
 * timestamp with timezone, not a locale-dependent Date.parse guess. */
export function validSitemapLastmod(value,now=Date.now()){
 if(typeof value!=="string"||!Number.isFinite(now))return false;
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(value);
 if(!m)return false;
 const [year,month,day]=m.slice(1,4).map(Number);
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(year<1||month<1||month>12||day<1||day>days[month-1])return false;
 const time=Date.parse(value);
 return Number.isFinite(time)&&time<=now;
}
export function inspectSitemapDates({indexXml,children,now=Date.now()}){
 const errors=[],documents=[];
 const inspect=(url,xml,tag)=>{
  const records=entries(xml,tag,{records:true});
  let dated=0;
  for(const {url:loc,lastmod} of records){
   if(lastmod===null)continue;
   dated++;
   if(!validSitemapLastmod(lastmod,now))errors.push({document:url,url:loc,lastmod});
  }
  documents.push({url,entries:records.length,dated,undated:records.length-dated});
 };
 inspect(SITE+"/sitemap-index.xml",indexXml,"sitemap");
 for(const url of productionSitemapChildren(indexXml)){
  const xml=children instanceof Map?children.get(url):children?.[url];
  inspect(url,xml,"url");
 }
 return {documents,errors};
}
/** The history ledger needs HTML entries and their actual date tags, but
 * must not interpret image or forum entries as HTML content history. */
export function canonicalSitemapRecords(xml){
 return entries(xml,"url",{records:true}).map(({url,lastmod})=>({url:normalized(url),lastmod}));
}
/** Validate the master index BEFORE requesting any child documents. */
export function productionSitemapChildren(indexXml,{requireComplete=true}={}){
 const sitemapFiles=entries(indexXml,"sitemap");
 // Retain the project-specific 30-child operational guard; the protocol cap above is independent.
 if(sitemapFiles.length<(requireComplete?3:1)||sitemapFiles.length>SITEMAP_LIMITS.children)invalid("Unexpected child sitemap count");
 if(new Set(sitemapFiles).size!==sitemapFiles.length)invalid("Duplicate sitemap child");
 for(const file of sitemapFiles){
  let url;try{url=new URL(file)}catch{invalid("Malformed sitemap child");}
  if(url.origin!==SITE||url.username||url.password||url.search||url.hash||url.href!==file)invalid("Offsite/noncanonical sitemap child "+file);
  if(!/^\/(?:sitemap-[0-9]+|image-sitemap|forum-sitemap)\.xml$/.test(url.pathname))invalid("Unexpected sitemap child "+url.pathname.slice(1));
 }
 if(requireComplete&&(!sitemapFiles.includes(SITE+"/image-sitemap.xml")||!sitemapFiles.includes(SITE+"/forum-sitemap.xml")||!sitemapFiles.some(file=>/^https:\/\/tractorvs\.com\/sitemap-[0-9]+\.xml$/.test(file))))invalid("Root index must include HTML, image and approved forum sitemap");
 return sitemapFiles;
}
export function parseProductionSitemapInventory({indexXml,children}){
 const sitemapFiles=productionSitemapChildren(indexXml);
 const htmlPages=new Set(),forumPages=new Set(),imagePages=new Set(),imageAssetPaths=new Set();
 let htmlChildren=0,imageChildren=0,forumChildren=0;
 for(const sitemapFile of sitemapFiles){
  let u;
  try{u=new URL(sitemapFile)}catch{invalid("Malformed sitemap child")}
  if(u.origin!==SITE||u.search||u.hash||u.href!==sitemapFile)
    invalid("Offsite/noncanonical sitemap child "+sitemapFile);
  const filename=u.pathname.slice(1);
  let type;
  if(/^sitemap-[0-9]+\.xml$/.test(filename)){type="html";htmlChildren++;}
  else if(filename==="forum-sitemap.xml"){type="forum";forumChildren++;}
  else if(filename==="image-sitemap.xml"){type="image";imageChildren++;}
  else invalid("Unexpected sitemap child "+filename);
  const xml=children instanceof Map?children.get(sitemapFile):children?.[sitemapFile];
  if(typeof xml!=="string")invalid("Missing fetched child "+filename);
  const pages=entries(xml,"url",{imageAssets:type==="image"?imageAssetPaths:undefined});
  if(type==="html" && !pages.length)invalid("Empty HTML sitemap "+filename);
  const target=type==="html"?htmlPages:type==="forum"?forumPages:imagePages;
  for(const raw of pages){
   const url=normalized(raw);
   if(target.has(url))invalid("Duplicate "+type+" page in sitemap "+url);
   if(type==="html" && /^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?forum(?:\/|$)/.test(new URL(url).pathname))invalid("Forum URL outside dedicated sitemap "+url);
   if(type==="forum" &&
       !/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?forum\/(?:[a-z0-9-]+\/)?$/.test(new URL(url).pathname))
      invalid("Non-forum URL in approved forum sitemap "+url);
   target.add(url);
  }
 }
 if(!htmlChildren||imageChildren!==1||forumChildren!==1)
  invalid("Root index must include HTML, image and approved forum sitemap");
 for(const url of forumPages)if(htmlPages.has(url))
  invalid("Forum page duplicated in HTML and forum sitemap "+url);
 const pages=new Set([...htmlPages,...forumPages]);
 for(const url of imagePages)if(!pages.has(url))
  invalid("Image sitemap references an unapproved or unlisted page "+url);
 const modelSets=new Map();
 for(const locale of LOCALES){
  const root=SITE+"/"+(locale==="en"?"":locale+"/")+"tractors/";
  if(!htmlPages.has(root))invalid("Missing "+locale+" catalogue landing");
  const s=new Set([...htmlPages].filter(url=>url.startsWith(root)&&url!==root)
   .map(url=>url.slice(root.length)).filter(slug=>/^[^/]+\/$/.test(slug)));
  if(!s.size)invalid("Missing "+locale+" model pages");
  modelSets.set(locale,s);
 }
 const reference=modelSets.get("en");
 for(const [locale,models] of modelSets)
  if(models.size!==reference.size||[...reference].some(x=>!models.has(x)))
   invalid("Localized model slug parity failed: "+locale);
 return {indexChildren:sitemapFiles.length,htmlChildren,htmlPages,forumPages,imagePages,
  pages,imageAssetPaths,modelsPerLocale:reference.size,modelCount:[...modelSets.values()].reduce((s,x)=>s+x.size,0),
  imagePagesAlreadyInHtml:[...imagePages].filter(x=>htmlPages.has(x)).length,
  imagePagesInForumOnly:[...imagePages].filter(x=>forumPages.has(x)).length};
}
/** Sample actual HTML daily, all canonical pages weekly (and explicitly in full mode).
 * Every locale gets a rotating window of model pages; editorial+forum are always included.
 */
export function selectProductionSeoPages(inventory,{mode="daily",day=0,samplePerLocale=20}={}){
 if(mode==="full")return [...inventory.pages];
 if(mode!=="daily"||!Number.isInteger(day)||day<0||
    !Number.isInteger(samplePerLocale)||samplePerLocale<1||samplePerLocale>100)
  invalid("Invalid daily audit sampling configuration");
 const nonModels=[],modelsByLocale=new Map(LOCALES.map(l=>[l,[]]));
 for(const url of inventory.pages){
  const m=new URL(url).pathname.match(/^\/(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/([^/]+)\/$/);
  if(m)modelsByLocale.get(m[1]||"en").push(url);
  else nonModels.push(url);
 }
 const selected=new Set(nonModels);
 for(const urls of modelsByLocale.values()){
  urls.sort();
  if(!urls.length)invalid("Empty locale sample");
  const start=(day*samplePerLocale)%urls.length;
  for(let j=0;j<Math.min(samplePerLocale,urls.length);j++)
   selected.add(urls[(start+j)%urls.length]);
 }
 return [...selected];
}

/** Explicit mode selection; a typo must not silently downgrade a full crawl. */
export function resolveProductionSeoMode(mode) {
 if(mode===undefined || mode==="daily")return "daily";
 if(mode==="full")return "full";
 invalid("Invalid SEO audit mode");
}

/** A completed network request is not enough: every planned canonical page
 * must reach the end of inspection, exactly once. */
export function verifyProductionSeoCoverage(inventory,planned,inspected,mode) {
 resolveProductionSeoMode(mode);
 const plannedSet=new Set(planned), inspectedSet=new Set(inspected);
 if(!plannedSet.size || plannedSet.size!==planned.length || inspectedSet.size!==inspected.length)
  invalid("Empty or duplicate crawl evidence");
 if([...plannedSet].some(url=>!inventory.pages.has(url)))invalid("Unlisted planned SEO URL");
 if(mode==="full" && plannedSet.size!==inventory.pages.size)invalid("Full SEO plan does not cover every sitemap page");
 if(inspectedSet.size!==plannedSet.size || [...plannedSet].some(url=>!inspectedSet.has(url)))
  invalid("Incomplete or mismatched live SEO inspection: "+inspectedSet.size+" of "+plannedSet.size);
 return {plannedPages:plannedSet.size,checkedPages:inspectedSet.size,totalIndexablePages:inventory.pages.size,fullCoverage:inspectedSet.size===inventory.pages.size};
}

/** One evidence row per planned URL, including unsuccessful and uninspected
 * pages. Counts are never inferred from a successful network request. */
export function buildProductionSeoPageEvidence(planned,results,problems=[],warnings=[]){
 const expected=new Set(planned);
 if(expected.size!==planned.length||!(results instanceof Map)||[...results.keys()].some(url=>!expected.has(url)))invalid("Invalid per-page audit inventory");
 const lookup=new Map(planned.map(url=>[url,{url,httpStatus:null,contentType:null,inspected:false,errors:[],warnings:[]}]));
 for(const [url,result] of results){
  const row=lookup.get(url);
  row.httpStatus=Number.isInteger(result.httpStatus)?result.httpStatus:null;
  row.contentType=typeof result.contentType==="string"?result.contentType:null;
  row.inspected=result.inspected===true;
 }
 for(const [issues,field] of [[problems,"errors"],[warnings,"warnings"]]){
  for(const issue of issues){
   const key=typeof issue.page==="string"&&issue.page.startsWith("/")?SITE+issue.page:issue.page;
   const row=lookup.get(key);
   if(row)row[field].push(issue.code);
  }
 }
 return [...lookup.values()].map(row=>({...row,outcome:row.errors.length?"error":row.inspected?"inspected":"incomplete"}));
}

/** Early warning is operational telemetry, not a search ranking metric.
 * Do not increase a hard guard merely to hide a capacity warning. */
export function sitemapCapacityReport({indexXml,children,inventory}){
 const count=(xml,tag)=>entries(xml,tag).length;
 const files=productionSitemapChildren(indexXml);
 const docs=[{url:SITE+"/sitemap-index.xml",bytes:Buffer.byteLength(indexXml,"utf8"),entries:files.length,limit:SITEMAP_LIMITS.children}];
 for(const url of files){
  const xml=children instanceof Map?children.get(url):children?.[url];
  if(typeof xml!=="string")invalid("Missing capacity input "+url);
  docs.push({url,bytes:Buffer.byteLength(xml,"utf8"),entries:count(xml,"url"),limit:SITEMAP_LIMITS.entries});
 }
 if(!(inventory?.htmlPages instanceof Set))invalid("Missing parsed HTML sitemap inventory");
 const ledger={used:inventory.htmlPages.size,limit:SITEMAP_LIMITS.ledgerHtmlPages,remaining:SITEMAP_LIMITS.ledgerHtmlPages-inventory.htmlPages.size};
 const warnings=[];
 for(const doc of docs){
  if(doc.bytes>=SITEMAP_LIMITS.xmlBytes*.8)warnings.push({url:doc.url,kind:"xml-bytes",used:doc.bytes,limit:SITEMAP_LIMITS.xmlBytes});
  if(doc.entries>=doc.limit*.8)warnings.push({url:doc.url,kind:"entries",used:doc.entries,limit:doc.limit});
 }
 if(ledger.used>=ledger.limit*.8)warnings.push({url:SITE+"/sitemap-index.xml",kind:"ledger-html-pages",used:ledger.used,limit:ledger.limit});
 return {documents:docs,ledger,warnings};
}
