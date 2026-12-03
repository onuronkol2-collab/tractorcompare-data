/**
 * Full-build meta-description QA for canonical, indexable TractorVS pages.
 *
 * A missing, duplicate or empty description is a structural SEO regression.
 * 160 characters is only an editorial/snippet heuristic, not a Google rule:
 * do not pad, invent facts or truncate technical identities to reach a score.
 * Noindex previews and search-engine ownership files are not editorial pages.
 */
import {builtHtmlDocuments} from "./built-html-documents.mjs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {readOpeningTagAttribute as attribute,googleIndexingBlockedByMeta} from "./seo-html-attributes.mjs";

/**
 * Scan actual opening tags without rewriting HTML. A regex strip of comments
 * and <script>...</script> can join separate fragments into a NEW <meta> or
 * <link> tag and make the SEO audit believe it existed in the source.
 *
 * The input is generated static HTML, not a browser sanitizer. Never execute,
 * echo into HTML, or mutate any source content; skip comments and rawtext
 * nodes in place, respecting quoted attributes and their embedded '>' signs.
 */
export function scanHeadTags(head,{document=false,includeJsonLd=false,includeMainText=false,includeMainRange=false,includeAnchors=false,includeElementTags=false}={}){
  const links=[],metas=[],titles=[],headLinks=[],headMetas=[],htmlTags=[],headTitles=[],headJsonLd=[],mainAnchors=[],mainTextChunks=[],h1Contents=[],anchors=[];
  const elementTags=[];
  let mainStart=null,mainEnd=null,h1Start=null;
  let inHead=false,inMain=false,headCount=0,mainCount=0;
  let templateDepth=0;
  let cursor=0;
  // Sticky matching reads the original string at the exact tag offset,
  // avoiding repeated suffix allocations without changing tag boundaries.
  const opening=/<(\/?)([a-z][a-z0-9:-]*)/iy;
  while(cursor<head.length){
    const start=head.indexOf("<",cursor);
    if(document&&includeMainText&&inMain&&!templateDepth){
      const chunk=head.slice(cursor,start<0?head.length:start);
      if(chunk.trim())mainTextChunks.push(chunk);
    }
    if(start<0)break;
    if(head.startsWith("<!--",start)){
      const close=head.indexOf("-->",start+4);
      if(close<0)break;
      cursor=close+3;
      continue;
    }
    opening.lastIndex=start;
    const match=opening.exec(head);
    if(!match){cursor=start+1;continue;}
    const afterName=start+match[0].length;
    if(afterName>=head.length||!/[\s/>]/.test(head[afterName])){
      cursor=afterName;
      continue;
    }
    let quote="";
    let end=-1;
    for(let position=afterName;position<head.length;position++){
      const character=head[position];
      if(quote){
        if(character===quote)quote="";
      }else if(character==='"'||character==="'"){
        quote=character;
      }else if(character===">"){
        end=position;
        break;
      }
    }
    if(end<0)break;
    cursor=end+1;
    const name=match[2].toLowerCase();
    if(match[1]){
      if(document&&includeElementTags&&!templateDepth)elementTags.push({name,closing:true,tag:head.slice(start,cursor)});
      if(name==="template"&&templateDepth)templateDepth--;
      if(document&&!templateDepth&&name==="head")inHead=false;
      if(document&&!templateDepth&&name==="h1"&&h1Start!==null){
        h1Contents.push(head.slice(h1Start,start));h1Start=null;
      }
      if(document&&!templateDepth&&name==="main"){
        if(includeMainRange&&inMain)mainEnd=start;
        inMain=false;
      }
      continue;
    }
    if(name==="template"){templateDepth++;continue;}
    const tag=head.slice(start,cursor);
    if(!templateDepth){
      if(document&&includeElementTags)elementTags.push({name,closing:false,tag});
      if(document&&name==="html")htmlTags.push(tag);
      if(document&&name==="head"){headCount++;inHead=true;}
      if(document&&name==="body")inHead=false;
      if(document&&name==="main"&&!inHead){mainCount++;inMain=true;if(includeMainRange)mainStart=cursor;}
      if(document&&!inHead&&name==="h1")h1Start=cursor;
      if(document&&inMain&&name==="a")mainAnchors.push(tag);
      if(document&&includeAnchors&&!inHead&&name==="a")anchors.push(tag);
      if(name==="link"){links.push(tag);if(document&&inHead)headLinks.push(tag);}
      else if(name==="meta"){metas.push(tag);if(document&&inHead)headMetas.push(tag);}
    }
    if(["script","style","title","textarea","noscript","iframe","xmp","noembed","noframes"].includes(name)){
      // Raw text/RCDATA and inert head noscript: do not count embedded markup.
      // HTML raw-text end-tag names may be followed by ASCII whitespace,
      // slash or >. Respect quoted closing-tag attributes, including >.
      // A lookalike such as </script-other> is NOT an end tag.
      const closing=new RegExp("</"+name+"(?=[\\t\\n\\f\\r />])(?:[^\"'>]|\"[^\"]*\"|'[^']*')*>","gi");
      closing.lastIndex=cursor;
      const endTag=closing.exec(head);
      if(!endTag)break;
      if(name==="title"&&!templateDepth){
        const value=head.slice(cursor,endTag.index);
        titles.push(value);
        if(document&&inHead)headTitles.push(value);
      }
      if((document||includeJsonLd)&&name==="script"&&!templateDepth&&(!document||inHead)&&
        (attribute(tag,"type")||"").trim().toLowerCase()==="application/ld+json"&&attribute(tag,"src")===null)
        headJsonLd.push(head.slice(cursor,endTag.index));
      cursor=closing.lastIndex;
    }
  }
  return document?{links,metas,titles,headLinks,headMetas,htmlTags,headTitles,h1Contents,headCount,mainCount,headJsonLd,mainAnchors,...(includeAnchors?{anchors}:{}),...(includeElementTags?{elementTags}:{}),...(includeMainText?{mainTextChunks}:{}),...(includeMainRange?{mainRange:mainCount===1&&mainStart!==null&&mainEnd!==null&&mainEnd>=mainStart?[mainStart,mainEnd]:null}:{})}:
    includeJsonLd?{links,metas,titles,headJsonLd}:{links,metas,titles};
}
/** Reuse an already parsed full document only for the same immutable HTML
 * within a call chain. Older callers passing head-only tokens are rescanned. */
export function documentAuditTokens(html,parsed){
 return parsed&&Array.isArray(parsed.headMetas)&&Array.isArray(parsed.headTitles)&&Array.isArray(parsed.h1Contents)
  ?parsed:scanHeadTags(html,{document:true});
}
const displayText=value=>value.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#(?:x[0-9a-f]+|[0-9]+));/gi,token=>{
  const key=token.slice(1,-1).toLowerCase();
  const names={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
  if(Object.hasOwn(names,key))return names[key];
  const number=key.startsWith("#x")?Number.parseInt(key.slice(2),16):Number.parseInt(key.slice(1),10);
  try{return String.fromCodePoint(number);}catch{return token;}
}).replace(/\s+/g," ").trim();

const locales=new Set(["tr","zh","hi","pt-br","fr","de","ru","ja","es"]);

export function inspectMetaDescription(html,file="index.html",parsedHead){
  const scan=documentAuditTokens(html,parsedHead);
  if(!scan.htmlTags.length)return null;
  // Actual head annotations only; real body robots restrictions also count.
  const metas=scan.headMetas;
  const canonical=scan.headLinks.some(tag=>(attribute(tag,"rel")||"").toLowerCase().split(/\s+/).includes("canonical"));
  const noindex=googleIndexingBlockedByMeta(scan.metas);
  // Only canonical, indexable pages are actionable. Other production gates
  // separately require published home/model pages and full canonical coverage.
  if(!canonical||noindex)return null;
  const found=metas.filter(tag=>(attribute(tag,"name")||"").toLowerCase()==="description");
  const description=found.length===1?displayText(attribute(found[0],"content")||""):"";
  const errors=[];
  if(scan.headCount!==1)errors.push("missing-or-duplicate-head");
  if(found.length!==1)errors.push("missing-or-duplicate-description");
  else if(!description)errors.push("empty-description");
  const locale=file.split("/")[0];
  return {description,length:description.length,locale:locales.has(locale)?locale:"en",errors};
}

/** Exact reuse is an editorial review signal, not proof of duplicate content.
 * Scope same-language groups to distinct canonical pages. Cross-language
 * groups compare only the same model route, not unrelated technical records.
 * A sampled crawl can establish observed reuse, never absence sitewide.
 */
export function descriptionReuseGroups(records){
  const same=new Map(),cross=new Map();
  for(const {file,description} of records){
    if(typeof file!=="string"||typeof description!=="string"||!description.trim())continue;
    const normalized=description.normalize("NFC").replace(/\s+/g," ").trim();
    const first=file.split("/")[0],locale=locales.has(first)?first:"en";
    const key=JSON.stringify([locale,normalized]);
    const group=same.get(key)??{locale,description:normalized,files:new Set()};
    group.files.add(file);same.set(key,group);
    const model=/^(?:(tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/([^/]+)\/index\.html$/.exec(file);
    if(!model)continue;
    const crossKey=JSON.stringify([model[2],normalized]);
    const candidate=cross.get(crossKey)??{slug:model[2],description:normalized,locales:new Map()};
    candidate.locales.set(locale,file);cross.set(crossKey,candidate);
  }
  return {
    sameLocale:[...same.values()].filter(g=>g.files.size>1)
      .map(({locale,description,files})=>({locale,description,files:[...files].sort()}))
      .sort((a,b)=>a.locale.localeCompare(b.locale)||a.description.localeCompare(b.description)),
    crossLocale:[...cross.values()].filter(g=>g.locales.size>1)
      .map(({slug,description,locales})=>({slug,description,locales:[...locales.keys()].sort(),files:[...locales.values()].sort()}))
      .sort((a,b)=>a.slug.localeCompare(b.slug)||a.description.localeCompare(b.description)),
  };
}

export function createMetaDescriptionCollector(root){
  const result={htmlDocuments:0,indexablePages:0,over160:0,byLocale:{},errors:[],longExamples:[],longPages:[]};
  const records=[];
  return {
    add(file,html,parsedHead){
      result.htmlDocuments++;
      const meta=inspectMetaDescription(html,file,parsedHead);
      if(!meta)return;
      result.indexablePages++;
      if(!meta.errors.length)records.push({file,description:meta.description});
      const group=result.byLocale[meta.locale]??={pages:0,over160:0};
      group.pages++;
      for(const code of meta.errors)result.errors.push({file,code});
      if(meta.length>160){
        result.over160++;
        group.over160++;
        result.longPages.push({file,length:meta.length,locale:meta.locale});
        if(result.longExamples.length<20)
          result.longExamples.push({file,length:meta.length});
      }
    },
    finish(){
      if(result.htmlDocuments===0)throw Error("No HTML documents found for meta-description QA");
      if(result.indexablePages===0)throw Error("No canonical indexable pages found for meta-description QA");
      // Stable complete inventory for editorial review, not a ranking/error gate.
      result.longPages.sort((a,b)=>b.length-a.length||(a.file<b.file?-1:a.file>b.file?1:0));
      result.reuse=descriptionReuseGroups(records);
      return result;
    }
  };
}

// Preserve the small legacy examples while making every advisory actionable.
export function metaLengthAdvisoryBatches(report){
  if(!Array.isArray(report?.longPages)||report.longPages.length!==report.over160)
    throw Error("Incomplete metadata length advisory inventory");
  const batches=[];
  const size=50,total=Math.ceil(report.longPages.length/size);
  for(let i=0;i<total;i++)batches.push({
    batch:i+1,batches:total,total:report.over160,pages:report.longPages.slice(i*size,(i+1)*size)
  });
  return batches;
}

export function auditBuiltMetaDescriptions(directory){
  const root=resolve(directory);
  const collector=createMetaDescriptionCollector(root);
  for(const {file,html} of builtHtmlDocuments(root))collector.add(file,html);
  return collector.finish();
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const report=auditBuiltMetaDescriptions(process.argv[2]||"site/dist");
    console.log("TRACTORVS_SITEWIDE_META_QA "+JSON.stringify({
      htmlDocuments:report.htmlDocuments,indexablePages:report.indexablePages,
      over160:report.over160,errors:report.errors.length,byLocale:report.byLocale,
      sameLocaleDescriptionGroups:report.reuse.sameLocale.length,crossLocaleDescriptionGroups:report.reuse.crossLocale.length
    }));
    if(report.longExamples.length)
      console.log("META_LENGTH_ADVISORIES "+JSON.stringify(report.longExamples.slice(0,12)));
    for(const batch of metaLengthAdvisoryBatches(report))
      console.log("TRACTORVS_META_LENGTH_REVIEW_BATCH "+JSON.stringify(batch));
    if(report.reuse.sameLocale.length||report.reuse.crossLocale.length)
      console.warn("META_DESCRIPTION_REUSE_REVIEW "+JSON.stringify(report.reuse));
    if(report.errors.length){
      console.error("META_DESCRIPTION_ERRORS "+JSON.stringify(report.errors.slice(0,30)));
      process.exitCode=1;
    }
  }catch(error){
    console.error("META_DESCRIPTION_AUDIT_FAILED "+String(error?.message||error));
    process.exitCode=1;
  }
}
