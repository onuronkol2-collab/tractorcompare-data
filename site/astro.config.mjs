import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import {readFileSync} from "node:fs";
import {buildConcurrency} from "./scripts/build-performance-policy.mjs";
import {buildResourceProfile} from "./scripts/build-resource-profile.mjs";
import {productionIndexingEnabled} from "./src/lib/public-indexing-policy.mjs";

// Only dates backed by a persistent rendered-content change audit are used.
// Never put the build time into every sitemap <lastmod>.
const recordedDates=JSON.parse(readFileSync(new URL("./src/data/sitemap-lastmod.json",import.meta.url),"utf8"));
if(recordedDates.version!==1||typeof recordedDates.dates!=="object")
  throw Error("Invalid provenance-based sitemap-lastmod map");


const siteUrl = process.env.SITE_URL;
const indexingEnabled = productionIndexingEnabled(process.env.PUBLIC_INDEXING_ENABLED,siteUrl);
const profileIntegrations = process.env.TRACTORVS_BUILD_PROFILE === "true" ? [buildResourceProfile()] : [];

export default defineConfig({
  ...(siteUrl ? { site: siteUrl } : {}),
  output: "static",
  build: {
    format: "directory",
    concurrency: buildConcurrency(process.env.TRACTORVS_ASTRO_CONCURRENCY),
  },
  integrations: indexingEnabled ? [sitemap({
    // These sitemap documents are built separately; include both in the single
    // root index so submitting sitemap-index.xml discovers ALL public content.
    // Keep the forum out of Astro's normal page list: only independently
    // approved public forum topics belong in the guarded forum sitemap.
    // @astrojs/sitemap 3.7.5 supports customSitemaps (introduced in 3.5.0).
    customSitemaps: [
      new URL('/forum-sitemap.xml',siteUrl).href,
      new URL('/image-sitemap.xml',siteUrl).href,
    ],
    // Only permanent HTML pages belong in the sitemap. 404/chooser URLs do not.
    filter: (page) => {
      const pathname = new URL(page).pathname;
      return !/^\/404(?:\.html|\/|$)/.test(pathname) && !pathname.startsWith('/language/')
        && !/^\/(?:tr\/|zh\/|hi\/|pt-br\/|fr\/|de\/|ru\/|ja\/|es\/)?explore(?:\/|$)/.test(pathname)
        && !/^\/(?:tr\/|zh\/|hi\/|pt-br\/|fr\/|de\/|ru\/|ja\/|es\/)?forum(?:\/|$)/.test(pathname);
      // UGC is intentionally excluded from XML sitemaps until real moderated
      // topics and independent content-quality reviews justify indexing.
    },
    serialize(item) {
      const pathname = new URL(item.url).pathname;
      const verified = recordedDates.dates[pathname];
      if(typeof verified==="string" && Number.isFinite(Date.parse(verified)) &&
         Date.parse(verified)<=Date.now())item.lastmod=verified;
      return item;
    },
    // hreflang is already emitted in each page head; unused XML namespaces are not needed.
    namespaces: { news: false, image: false, video: false, xhtml: false },
  }), ...profileIntegrations] : profileIntegrations,
});