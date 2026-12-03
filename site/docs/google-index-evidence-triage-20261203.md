# Google index evidence triage — 3 December 2026

This local-only helper complements the existing #948 incident probe. It does not
access Google, Cloudflare, or the production site; it does not change any
publication decision. Keep all input and output outside Git and public build
directories. No raw search queries, private report rows, tokens, or real
inspection receipts belong in the repository.

## Evidence contract

1. Obtain a bounded exact-model public report using the existing
   `site/scripts/model-indexing-incident.mjs` on the independently confirmed
   production SHA. Record the actual UTC completion time locally; wrap its
   unchanged JSON in an object with `capturedAt` and `report`.
2. For only those exact URLs, obtain Google's indexed URL Inspection API
   response with an authorized read-only connection. The API reports the
   indexed version, not a live test. For each request record its exact
   `inspectionUrl`, actual UTC `inspectedAt` and unchanged `response` object.
   Wrap these in an object with `source: "google-url-inspection-api"`,
   `siteUrl: "sc-domain:tractorvs.com"` and `rows`. Leave missing inspections
   absent; never invent an API response from Search Analytics.
3. Invoke locally with the exact SHA and actual observation time:
   `node site/scripts/google-index-evidence-triage.mjs PRIVATE_PUBLIC_JSON PRIVATE_GOOGLE_JSON EXACT_SHA AS_OF_UTC [RELEASE_PUBLISHED_UTC]`.
   The optional release time is an independently verified deployment time, not
   the commit timestamp. Default maximum receipt age is 24 hours. An old Google
   crawl may remain in a newly retrieved response; timestamp comparison is not
   proof of which release Google actually crawled.

## Decision boundaries

Current public response/discovery evidence, eligible inventory, historical
Google index observations, and missing or stale evidence remain separate.
A Google-reported robots, noindex, canonical or HTTP problem is not permission
to remove a directive or security control. A canonical PASS is not ranking
success or a live Googlebot result. Verify Google's live inspection, Page
Indexing/Crawl Stats and verified Googlebot events in Cloudflare before causal
claims or changes. Do not use a user-agent spoof as verified crawler evidence.

Official API:
- https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect
- https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult

Regression fixtures are synthetic. This is DEVAM preparation; the tests are
authored, not executed. No API connection, automated inspection, CI, branch,
release, or new indexation has been performed by this helper.
