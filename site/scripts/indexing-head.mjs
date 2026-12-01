// Shared read-only inspection of real head tags, not inert markup.
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr,googleIndexingBlockedByMeta,publicSearchMetaRestrictions} from "./seo-html-attributes.mjs";
/** Google can honor real robots meta tags in the body as well as the head.
 * Avoid scanning full page HTML unless the remainder contains a candidate.
 * The shared scanner ignores comments, script text, templates and inert tags. */
export function googleIndexingBlockedInHtml(html,headMetas){
 if(googleIndexingBlockedByMeta(headMetas))return true;
 const headEnd=/<\/head\s*>/i.exec(html);
 const remainder=headEnd?html.slice(headEnd.index+headEnd[0].length):html;
 return /(?:robots|googlebot)/i.test(remainder)&&googleIndexingBlockedByMeta(scanHeadTags(html).metas);
}
export function readIndexingHead(html){
 const head=/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html)?.[1];
 const {links,metas}=scanHeadTags(head??"");
 return {
  hasHead:head!==undefined,
  canonical:links.filter(tag=>(attr(tag,"rel")||"").trim().toLowerCase().split(/\s+/).includes("canonical")).map(tag=>attr(tag,"href")),
  noindex:googleIndexingBlockedInHtml(html,metas),
  refresh:metas.some(tag=>(attr(tag,"http-equiv")||"").trim().toLowerCase()==="refresh")
 };
}

/** Shared inert-aware HTML scanner; real body directives remain in scope. */
export function publicSearchRestrictionsInHtml(html,headMetas){
 if(!headMetas)return publicSearchMetaRestrictions(scanHeadTags(html).metas);
 const issues=new Set(publicSearchMetaRestrictions(headMetas));
 const end=/<\/head\s*>/i.exec(html),remainder=end?html.slice(end.index+end[0].length):html;
 if(/(?:robots|googlebot|bingbot)/i.test(remainder))for(const issue of publicSearchMetaRestrictions(scanHeadTags(html).metas))issues.add(issue);
 return [...issues];
}
