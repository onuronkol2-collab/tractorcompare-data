import type { APIRoute } from "astro";
import {productionIndexingEnabled} from "../lib/public-indexing-policy.mjs";

export const prerender = true;

// The Astro site URL is configured from SITE_URL in astro.config.mjs.
// Read it from APIContext.site rather than import.meta.env.SITE_URL:
// unprefixed custom variables are not necessarily exposed via Vite import.meta.env.
export const GET: APIRoute = ({ site }) => {
  const siteUrl = site?.toString();
  const canIndex = productionIndexingEnabled(import.meta.env.PUBLIC_INDEXING_ENABLED,site);

  const body = canIndex
    ? `User-agent: *
Allow: /

# Public canonical pages and crawlable resources remain accessible.
# Query variants consolidate through canonical/noindex responses, not robots blocks.
# Search discovery (not a statement of training rights).
# Separate search agents remain allowed; the wildcard policy is unchanged.
User-agent: OAI-SearchBot
User-agent: Claude-SearchBot
User-agent: PerplexityBot
Allow: /

Sitemap: ${new URL("/sitemap-index.xml", siteUrl).toString()}
Sitemap: ${new URL("/image-sitemap.xml", siteUrl).toString()}
Sitemap: ${new URL("/forum-sitemap.xml", siteUrl).toString()}
`
    : `User-agent: *
Disallow: /
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
};
