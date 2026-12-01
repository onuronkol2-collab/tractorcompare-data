# First-party growth evidence and source-based discovery — DEVAM follow-up

## Inputs and purpose

Use the connected Google Search Console and GA4 reports as separate first-party observations. No private query rows, account exports or analytics credentials belong in Git, public HTML, or build artifacts. The new read-only local helper `site/scripts/growth-evidence-review.mjs` reads explicitly normalized JSON from a private location and writes only to stdout. It does not initiate crawling, index submissions, API calls, deployment or tracking.

For GSC, choose the web search type and finalized dates. Export page + query and date-only property rows separately for the same selected window. Normalize to `{property:"sc-domain:tractorvs.com", searchType:"web", dimension:"page-query", finalized:true, startDate, endDate, rows:[{url,query,clicks,impressions,position}], dailyRows:[{date,clicks,impressions,position}]}`. The Windsor connector uses `page` for URL and may include multiple search types: filter explicitly to web before normalization. Numeric counts must be integers. Use the exact canonical URLs from a current verified inventory if available. Without it the helper only checks URL syntax, not live index status. Exclude query variants, unrelated hosts and blank query rows rather than turning them into fabricated traffic.

For GA4, normalize a separate private daily report to `{source:"ga4",property,startDate,endDate,dailyRows:[{date,sessions,engagedSessions}]}`. Do not add daily users, combine GSC clicks and GA4 sessions as if equivalent, or equate an AI channel label with citation evidence.

After authorized TEST, use `node site/scripts/growth-evidence-review.mjs /private/current.json [ /private/previous.json ]` (omit brackets; optional prior same-length adjacent finalized window). Keep private outputs out of the repository. Missing daily rows block period comparisons; unmatched query/page rows never become zero. An observed same-language query on multiple pages is an editorial review candidate, not proof of cannibalization. Default 10-impression and 2%-CTR criteria are review heuristics, not a traffic or ranking forecast.

## Prepared content and UX

- STEYR 6170/6180/6200 IMPULS, existing exact international manufacturer brochure identities, eight rows each; dated published OEM evidence and complete source/measurement/transmission gate required. Rated and maximum kW/CV, torque and speed, fuel tank. Do not derive one unit from another, infer model year, claim independent tests or equal consumption.
- Keep held CERVUS family disabled. Its existing cylinder-count discrepancy and other unresolved measurement distinctions are not overridden.
- Three separate manufacturer-only power answer types (rated kW, maximum kW, maximum boost kW). Exact reviewed key/context/spec-name combinations only; source, units and contradictory public rows checked. No inferred ISO number, no boost as sustained/PTO power. All ten language editions; no new indexable route.
- Existing reviewed family panels gain accessible locale-preserving pair comparison links into the existing compare UI; query variants remain noncanonical and nofollow. No new duplicate pages.
- Google Search Central confirms core SEO and useful people-first content remain central to AI search; special AI markup is not required: https://developers.google.com/search/docs/appearance/ai-features and https://developers.google.com/search/docs/fundamentals/ai-optimization-guide.

## TEST acceptance

Reconcile current main and concurrent work, then run mandatory protected checks, new unit suites and browser acceptance on populated real catalog. Verify the family table on all ten locales, exact source URLs, units and conditional claims; test missing/changed evidence, existing LS/TAFE/Valtra panels, direct pair restoration, mobile 44px links and keyboard interaction. Check the full sitemap/canonical/locale/structured-data gates and actual production SHA before asserting a live release.

No test, build, production write, paid service or new indexing notification initiated during DEVAM. Real traffic changes, ranking, search indexing and AI citation performance require later measurement; no 1,000-per-day guarantee.
