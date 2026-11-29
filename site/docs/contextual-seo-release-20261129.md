# Contextual SEO diagnostics — release completion

The authorized #810 cohort is a read-only internal-link and GSC page-priority diagnostic, not automatic content changes or traffic promises. Reconciled against main 362d5a56a83167474045040a8a2d45d7210884b9. No overlap with field observation or protected sitemap fixes.

Root cause of incomplete protected CI: the five diagnostic paths triggered build, production safety and AGENTS checks, but not the mandatory browser and sitemap preview workflows. Both PR path filters now include the diagnostics and their contract test. Production safety runs the report against the actual built public sitemap and HTML, records ten-language summary and retains a public-route-only artifact. An incomplete graph must not produce negative/orphan claims; full graph observations and Search Console evidence remain distinct. No private analytics or credentials are exported. No protection or review gate relaxed.

The sitemap workflow modification is itself a monitored main push path: after protected merge, the existing trusted writer rebuilds from the final main revision. Expired machine candidates use the existing strict reconciliation protocol; no manual change to candidate identity, lastmod or timestamps. Final production and Search Console verification are separate.
