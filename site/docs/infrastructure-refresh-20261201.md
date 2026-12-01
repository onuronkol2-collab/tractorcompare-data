# Infrastructure refresh checkpoint — 2026-12-01

Scope: owner requested a consolidated refresh; preparation only under AGENTS.md. Preserve #913 and independent publication lanes.

## Prepared changes
- Node 26.13.1 → 26.14.0 (official LTS release 2026-11-30), manifests, both lockfile engine declarations, three selector files, build contract and CI workflow pins.
- Remaining Node 22 photo research jobs: 22.23.4 → 22.23.5 security patch; preserve separate runtime line.
- Two photo research workflows: previously stale checkout/setup-node/setup-python refs advanced to immutable verified SHA pins (7.0.1/7.1.0/7.1.0); mutable upload-artifact references likewise pinned to 7.0.2. Python 3.12 → 3.15.2, Pillow 12.3.0 → 13.0.0, validation PyYAML 6.0.2 → 6.0.4. All event gates, permissions, credentials, research limits and release gates preserved.
- Audited the 70 workflow files for runtime/action pins. Existing npm 12.2.3, Astro 7.4.13, sitemap 3.7.6, Vite 8.4.0, Playwright 1.65.1, Deno 2.9.8, Python 3.15.2, Supabase JS 2.119.2, Lighthouse 13.6.0, torch 2.15.0, transformers 5.24.1 and sentencepiece 0.2.3 retained; verify current registry tags again at TEST.

## Outstanding registry resolution (not implemented)
Wrangler 4.170.0 published 2026-12-01. Verified metadata indicates workers-utils 0.60.0, Miniflare 5.20261129.0-beta and workerd/platform packages 1.20261129.1. Extracted Linux ARM64 package SRI had invalid SHA-512 base64 length on repeated retrieval. Never guess missing integrity characters or publish an incomplete package graph. DNS in local shell is unavailable. Both manifests and lockfiles therefore retain Wrangler 4.169.1; no package-resolution changes are claimed.
At authorized TEST, reuse the previously successful #873 lockfile-bootstrap procedure on the isolated candidate. Use actual npm 12.2.3 and Node 26.14.0 with public registry to regenerate root and standalone site lockfiles together, resolve compatible stable transitive releases, check integrity and graph, verify npm ci for both layouts, align the hardcoded Wrangler contract and its tests, and remove any temporary bootstrap workflow. Do not apply direct latest-major overrides to incompatible transitive dependencies. Verify all remaining transitive packages with npm outdated/audit rather than assuming they are current. Keep compatibility_date 2026-11-29 until a newer supported runtime date is proven. Do not change provider-managed Cloudflare build settings without confirming their actual pinned Node version.

Supabase managed PostgreSQL 17.12, six installed extensions match their environment defaults. Major upgrade availability and compatibility not established; no database writes. Provider-managed services and ChatGPT connectors are not npm packages. No additional cost or production change. CI and live validation not performed.

Sources:
- https://nodejs.org/en/blog/release/v26.14.0
- https://nodejs.org/en/blog/release/v22.23.5
- https://github.com/cloudflare/workers-sdk/releases/tag/wrangler%404.170.0
- https://pypi.org/project/Pillow/13.0.0/
- https://pypi.org/project/PyYAML/6.0.4/
- https://github.com/onuronkol2-collab/tractorcompare-data/pull/873

## Follow-up preparation (same batch)
- Resolved earlier registry metadata transcription error by mapping the structured npm registry response directly to both lockfiles. Nine coordinated packages updated: Wrangler 4.170.0, workers-utils 0.60.0, Miniflare 5.20261129.0-beta, workerd 1.20261129.1 and five platform binaries. Metadata graph keys, dependency edges, registry tarball URLs, canonical SHA-512 syntax, install-script and platform metadata were compared before writing. Actual tarball verification/npm ci is still pending TEST.
- Supabase JS 2.120.0 (2026-11-30) pinned in both actual repository Edge Function imports; remote deployments unchanged. Deno typecheck and safe deployment parity still pending.
- Cloudflare Dec 1 flags (Temporal and WebAssembly stack trace naming) reviewed: existing Worker entrypoint does not reference those features. Retain 2026-11-29 until bundled runtime supports Dec 1 and preview verifies it; do not advance a date blindly.
- Latest ws 8.23.1 observed, but current Miniflare explicitly requires 8.21.0; do not override exact upstream dependency. Other verified latest packages remain unchanged. Full transitive registry comparison and vulnerability audit still require actual npm resolution, not claims based on version strings.
- Added registry integrity and Wrangler platform-chain structural guards and negative regression coverage; not executed.

## Full inventory inspection checkpoint
- Both prepared lockfiles: 419 external package records each, 358 distinct names; zero version, tarball or integrity drift across identical paths. Root has 422 total package map entries; standalone 420, including workspace metadata.
- First ordered public registry scan: 180 names attempted, 150 verified, 93 all installed copies match latest, 57 have at least one different version; 30 retrieval errors including service rate limits. The other 178 names were not scanned in that ordered pass. Separate targeted lookups were performed but are not double-counted. Do not treat 208 unverified names as current. Dist-tag differences alone are not security vulnerabilities or compatible upgrades.
- Reviewed constraints: Miniflare pins ws 8.21.0 (latest 8.23.1), sharp 0.35.5; Astro uses sharp 0.35.6. Wrangler pins @types/yargs 17.0.24 and path-to-regexp 6.3.0. @cspotcode/source-map-support pins @jridgewell/trace-mapping 0.3.9. Astro/Vite plugin pins Rolldown 1.2 vs 1.3 and matching native binaries; no mixed ABI upgrades. Babel 8 is outside Magicast/Babel 7 ranges; h3 2 outside unstorage's h3 1 range; unstorage latest tag is a 2.0 beta. Other reviewed differences likewise reflect exact or incompatible parent ranges. Do not force these via overrides.
- Prepared an explicit read-only audit: npm run audit:versions; scans all public registry names from both locks, checks root/site parity, bounds concurrency and stops on access/rate limits, reports unverified records and a nonzero exit code when incomplete. No credentials or install hooks. After TEST authorization run in a trusted npm environment; additionally execute npm outdated --all --json and npm audit --json for actual solver/security evidence, review findings and regenerate compatible locks with npm if required. New offline regression tests prepared, not run.
- Python public latest checks: Pillow 13.0.0, PyYAML 6.0.4, torch 2.15.0, sentencepiece 0.2.3. CPU wheel compatibility and resolved Python transitive dependencies still need trusted runner evidence. GA4 gtag.js, Clarity tag and Cloudflare beacon use provider-managed URLs, not locally pinned SDK packages; leave consent controls intact. Gemini v1beta and Cloudflare API v4 are endpoint families, not evidence of outdated libraries. No API/model migration without provider compatibility evidence.
- Cloudflare Dec 1 Temporal opt-in confirmed in official changelog. Existing app has no demonstrated requirement for it and local workerd is dated Nov 29. Keep current compatibility date pending actual runtime preview.
