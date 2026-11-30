// Shared read-only inspection of real head tags, not inert markup.
import {scanHeadTags} from "./verify-sitewide-meta-descriptions.mjs";
import {readOpeningTagAttribute as attr,googleIndexingBlockedByMeta} from "./seo-html-attributes.mjs";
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
