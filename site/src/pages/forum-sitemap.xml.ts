import type {APIRoute} from "astro";
import {productionIndexingEnabled} from "../lib/public-indexing-policy.mjs";
import {validSitemapLastmod} from "../../scripts/production-sitemap-inventory.mjs";
import {LOCALES,localizedPath} from "../lib/locales.ts";
import {publishedForumTopics,isIndexableForumTopic} from "../lib/forum.ts";

// Supplemental indexable-only forum sitemap. Unlike a raw sitemap of all UGC,
// this includes no pending posts, hidden tests or thin/disapproved translations.
export const prerender=true;
const escapeXml=(v:string)=>v.replace(/&/g,"&amp;").replace(/</g,"&lt;")
 .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
export const GET:APIRoute=async ({site})=>{
 const indexable=productionIndexingEnabled(import.meta.env.PUBLIC_INDEXING_ENABLED,site);
 const urls:string[]=[];
 if(indexable){
  for(const locale of LOCALES){
   const visible=(await publishedForumTopics(locale)).filter(isIndexableForumTopic);
   if(visible.length){
    urls.push('<url><loc>'+escapeXml(new URL(localizedPath(locale,"/forum/"),site).toString())+'</loc></url>');
   }
   for(const topic of visible){
    const url=new URL(localizedPath(locale,"/forum/"+topic.slug+"/"),site).toString();
    // Use a verified ISO calendar/timestamp, never a rolled-over date or build time.
    const lastmod=validSitemapLastmod(topic.updated_at)?new Date(topic.updated_at).toISOString():null;
    urls.push('<url><loc>'+escapeXml(url)+'</loc>'+
      (lastmod!==null?'<lastmod>'+lastmod+'</lastmod>':"")+
      '</url>');
   }
  }
 }
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n'+
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join("")+'</urlset>';
 return new Response(xml,{headers:{"Content-Type":"application/xml; charset=utf-8",
  "Cache-Control":"public, max-age=900"}});
};
