# TractorVS 2030 — shared transformation inventory

Owner instruction, updated 1 December 2026: 53 content-backed first-release projects remain in active scope after the owner narrowed the scope. 85 original project IDs are cancelled (including the 14 games). Earlier 124-project milestones below are historical only. All 14 game projects (IDs 76–89) are cancelled; their stable IDs are retained in cancelledProjects for audit only. Do not start, continue, test or publish standalone games, recreational quizzes or arcade features under any other name unless the owner explicitly changes this instruction. Preserve practical farm calculations, evidence-based field comparisons and non-game user tools. Develop compatible, independently useful slices with shared foundations, not isolated sites. No CI, PR, merge or live deployment before the existing TEST authorization. Read current AGENTS.md and open PRs before writes. Keep a single source of truth for project IDs and distinguish an existing partial feature, draft, verified implementation, approved test and actual production evidence. Inventory status is deliberately unverified; do not infer absence or completeness from it.

## Shared foundation contracts

- Canonical tractor identity and variant/market/year; provenance and measurement units.
- Device-local workspace before account synchronization; explicit consent, export/deletion, RLS and migration review before cloud writes.
- Shared localized copy, keyboard/mobile accessibility, responsive UI, opt-in analytics; no fabricated usage or external data.
- Date/region and provider provenance for weather, pricing and market data; no external paid calls without consent.
- Moderation/reporting, rights, privacy, abuse controls and applicable legal review before community or commerce publication.
- Lazy-load optional 3D and maps; keep core catalog fast.
- Public discovery only for real useful pages, not empty indexable shells; preserve established canonical URLs.

## Delivery lanes

1. Reuse and audit existing field lab, fuel decisions, cost calculator, research workspace, market research, forum and catalog rather than duplicating them.
2. Daily usefulness: local field diary and season/operation breakdown (prepared code in this candidate); garage, maintenance, tasks and cost workspaces next.
3. Discovery and sharing: verified identities, source-backed tools, privacy-aware share cards and embeddable public comparisons.
4. Evidence-intensive features: prices, weather, agricultural research and regional eligibility require authorized, fresh sources.
5. Community, trade and cloud sync depend on security/moderation/legal readiness; no fake listings or users.
6. Advanced computer vision, audio, satellite, AR/VR and telemetry require real data, rights and validation; never fake functionality.

## Acceptance and metrics

For each project record current implementation evidence, user journey, data and consent needs, specific positive and negative acceptance cases, locale coverage, mobile accessibility, performance, release SHA and production verification. Measure real organic clicks, completed jobs, repeat use and voluntary sharing with consent; never expose private traffic metrics or personal field records in public project files. Use the JSON inventory for tracking; status must be updated with evidence, not assumptions.

## Candidate checkpoint

Prior detached candidate 90bce8ca83aea6509b5ee4bfcb49004296a420cc added a device-local field log and tests. This candidate extends it with calendar-year filtering, operation-level weighted fuel and area/hour totals, and filtered CSV export. Both candidates were included in PR #905, merged as 77b45311b2a07f0086c69e36cae5e8cd9be15e67; owner TEST workflow 46592908720 reports successful scan, merge and verify-live. Feature-specific browser acceptance is separate evidence. Reconcile against current main and concurrent PRs only at authorized TEST. No paid service or new database is required for this slice. A calendar year is not an agronomic growing season; label it as season (year), and use the entered work date. Remaining projects must not be marked implemented based on this inventory.

## Daily-use candidate (1 December 2026)
Farm Daily, Maintenance Radar, Farm Tasks and Smart Workshop share one private planner slice. Manual date deadlines; task/maintenance categories; overdue/today/upcoming/completed grouping; completion/reopen/delete with confirmation. No background alerts or diagnosis; the machine manual or qualified service determines dates. Local-only validated storage; corrupted storage is not silently overwritten. Ten locales; home link; unit tests prepared. Candidate is not tested or published. Preserve the current content-backed scope and cancelled game scope.

Prepared offline browser coverage for planner persistence, completion, reopening, deletion confirmation, corrupt storage preservation, ten localized home links, and field-log year-filtered CSV. These tests have not been run; normal TEST workflow must include them.

## Machine register and recorded-fuel scenario (1 December 2026)
Private manual machinery registry, optional next-service meter, update and delete confirmation, link to task planner. No diagnosis, automatic interval, model identity mapping or telemetry. Field diary now estimates the selected year's fuel cost using one manually entered price in the user's chosen currency, not historic spending; price is not persisted. Ten languages. Unit and browser acceptance still required. No new indexable placeholder pages.

Field diary writes now fail closed on malformed/duplicate/oversized local records, preserving raw storage. Added offline browser scenarios for garage meter changes, selected-year fuel cost, invalid price, reload and corrupt storage. Tests remain unexecuted under DEVAM.

## Private farm accounts and harvest (1 December 2026)
My Harvest, Farm Wallet and Farm Profit share a manual local record book: income/expense with exact hundredths, separate currency totals, calendar-year filter, crop-specific weighted yield, six existing area conversion units, confirmation before deletion and export of all records as JSON. Cash flow is not accounting profit, area counts harvest events rather than unique land. No exchange rates, prices, bank data or automatic import. JSON export is readable but no restore UI yet. Ten locales and a home entry, unit tests prepared. DEVAM only.

Prepared offline browser scenarios for separate currencies, harvest unit conversion, year filtering, full JSON export and corruption preservation; not executed under DEVAM.

## Shared private workspace continuity
Four-section JSON backup, local-only, unencrypted; validated section-by-section additive restore with preview, confirmation, same-ID conflict rejection and stale-preview protection. No replacement or cloud upload. Field diary accepts six existing area units with canonical hectare storage, optional garage machine ID and machine/year filtering. Deleted machine references remain in field history, CSV includes a machine ID column only when selected records have a machine. Machine associations are manually assigned, not telemetry. DEVAM; not tested or live.

Prepared unit and offline browser coverage for four-section export/restore, conflict and limit rejection, machine assignment, decare conversion, filtered cost and CSV formula-prefix protection. No tests run. Same-browser backup writes compare the previewed value before committing; localStorage does not provide a cross-tab transaction, so simultaneous writes are not guaranteed conflict-free.

## Public equipment reference and evidence coverage
Existing farm cost route gains three explicitly hypothetical worked examples with static links and load actions, copyable numeric reports excluding private workspace records, and per-brand counts of published model records with at least one reviewed equipment fact. Counts are derived at build time from the existing reviewed equipmentContext; no fake catalog data, no separate thin pages, no claim of compatibility or independent traffic uplift. Ten locales; tests prepared, not executed. No paid provider.

Added formula-safe public brand coverage CSV export and a jump link in the existing decision tool navigation. Prepared offline browser scenarios for example prefill, manual clipboard fallback, report invalidation after edit, missing information and ten locales. Public aggregates must be validated against actual build data and page performance before publication; no traffic increase asserted.

## Technical source network and service question draft
Public articles route gains source-domain aggregates using the existing modelSourceIndex evidence gate. Distinct published model records, linked specification counts, manufacturer/independent overlaps and up to three example model links per domain; no reliability ranking or fault-frequency claim. Source counts may overlap across domains. CSV contains aggregate data only. Model pages link to the existing articles route. Service question builder asks for observed symptoms and context; no diagnosis, instructions to reproduce a hazard, storage, automatic submission, or external provider. Ten locales. 2026-only brand-failure/reliability claims remain excluded until qualifying evidence exists. DEVAM candidate, not tested.

Visible overlap caveat and invalid-report feedback added for all ten locales. Prepared offline browser tests for local report generation, clipboard fallback, no persistent report content, stale-output invalidation and localized source/model/forum links. Source aggregate counts require actual catalog build and production verification. Tests not executed under DEVAM.

## Public source citation
Ten-locale model pages gain a text citation and escaped, script-free HTML link to the canonical public model. No third-party scripts, private data, implied endorsements, tracking parameters or forced backlinks. This is a basic distribution foundation, not a live embed or dealer widget. Unit tests prepared; no execution or deployment.

## All-project release-readiness audit
All 124 non-game concepts now have specific user-journey acceptance criteria and remaining dependencies in project-inventory.json. Related code paths were checked against the candidate Git tree; this does not certify feature completion. External data, AI, marketplace, social moderation, rights, hardware and regional compliance gates cannot be replaced with placeholders. No project is marked release-verified by this audit. Existing core releases are not implied to be broken. The entire candidate still requires authorized TEST, current-main reconciliation, code/build checks and affected-feature live acceptance.

## Four practical first-release tools
Manual irrigation volume, job cost/markup, constant-load energy and user-supplied emissions-factor arithmetic. No invented prices or factors, crop water recommendations or carbon certification. Ten languages, existing farm-cost page. Unit tests prepared, not run.

Manual price comparison on the existing farm-cost page: two dates, a shared item/grade, market, currency and unit, optional observation references, price difference and relative change. No storage, live data, exchange-rate/inflation adjustment or appraisal. This is a shared partial foundation for price-related projects, not a market feed. Tests prepared, not executed.

Prepared local browser scenarios for all four calculators, stale-output invalidation, price/date validation and ten-language routes. Hardened the price baseline to the same positive lower bound as the input. Initial translation-array guard caught an off-by-one before any commit; all ten arrays then verified for shape at authoring time. No tests executed. The large candidate remains unmerged; it is not proof of completed projects or production readiness.

## Shared farm overview and calendar
One private dashboard displays current local-day field work, task counts, manually chosen service target counts and monthly harvest records. A month agenda reads existing task records. All four sections refresh on local save or storage events; missing or damaged storage shows unknown rather than zero and is never overwritten by the overview. No cloud tracking, scheduled notification or full digital twin. Ten locales. Current candidate was consolidated onto main 33eed055f3dd35f653590a5c031aea6fad17ec27 with the analytics changes and responsive FieldLog CSS preserved. Original preparation remains at c4028d561cd22b9da994591a814a7a3197fbbf18. Tests prepared, not executed.

## Documented catalog atlas
Build-time public aggregate groups for recorded market, model year and unambiguous approved engine-model evidence. Missing and conflicting labels remain unknown. One catalog record per group; bounded examples link to actual localized model pages. CSV contains aggregate counts only. No map, production/sales/availability estimates, historical snapshots, agricultural statistics or part compatibility claims. Ten locales; unit tests prepared, not executed.

## Farm commerce and service request drafting
Fourteen distinct localized request categories in a shared local draft tool, explicitly not a marketplace, dealer/job directory, booking system or transaction service. No automatic posting. Replaced brittle numeric translation positions with named copy keys and verified the ten copy schemas before writing Git objects. Home links to the request and daily farm overview. Unit tests prepared, not executed; all genuine provider/listing/legal gates remain.

## Public model source cards
Model citation now supports an explicitly user-triggered local PNG export with exact public model record label and canonical source URL, wrapping across scripts. No external fonts, photos, performance numbers, private inputs or implied manufacturer endorsement. Unit and offline browser PNG acceptance prepared. Added browser coverage for fourteen request choices, draft reset, private storage boundary and all ten article locales. No tests or deployment executed under DEVAM.

## Documented answer finder and guided reading
Search a compact public model index containing only models with existing evidence-reviewed answers, using the same conflict-filtering gate as model pages; link to the actual answer section, no generated numerical facts. Localized guided reading of existing selection, glossary, power, hydraulic and PTO articles with English-only body disclosure and page-local completion checklist; no game, certification, AI provider or manual rights expansion. Ten locales, 20 search results maximum. Unit tests prepared, not executed.

## Independent test document index
References only source rows explicitly typed independent_test and passing reviewedIndependentSourceUrl, verified-date and unresolved-conflict checks. Count model records and linked specification entries, not actual test events or reliability. No source document copied; links and aggregate CSV only. Preserve non-Latin combining marks in answer search. Prepared browser acceptance for reading checklist, exact model links and ten locales. No CI or test execution.

## Owner scope reset — content and real functionality only
53 retained, 85 cancelled in total (including 14 games), 71 newly cancelled from the previous 124 non-game concepts. 36 standalone concepts retain only their useful shared function through an explicitly named surviving project; this is not a completed original concept. Retained labels, acceptance goals and remaining gates are rewritten to match actual first-release functionality. No existing live features removed. No fake data, empty routes or unsupported integration. Inventory and permanent agent rule are updated; old progress totals in historical sections do not apply. All active projects remain untested or unverified in the consolidated candidate.

## Consolidated first-release integration hardening
Added localized jump navigation for farm cost, price observations, partial budget, ownership alternatives and new article tools. Example equipment inputs clear the selected real model; malformed machine filters fail closed; a removed machine selection is preserved until the user consciously changes it rather than silently losing the association. Backup import/export now share a UTF-8 byte cap and exact top-level shape; small decimal amounts like .01 accepted without floating point money conversion. Unit and browser regressions prepared, not executed. Current main preserved, 53 active scope unchanged.

## 53-project acceptance matrix
Every retained project now has a concrete route, existing or newly prepared unit/browser suites, locale-policy caveat and explicit pending release state in project-inventory.json. All referenced existing suite paths were checked in the Git tree. Existing finance, comparison, forum, glossary and mobile components are reused; no duplication or fake content. A new integrated farm overview test covers same-page task refresh, persistence, damaged storage isolation and ten locale anchors. Updated the existing navigation regression to match the actual expanded menu. These mappings are not passed tests. DEVAM only, no CI, PR, merge or production verification.

## PR #910 first TEST recovery
Initial real checks reported 4,950 model-page and 40 other digest changes; the 85% mass-change guard correctly blocked publication. Reverted model-detail additions to exact base, moving the working source-card/citation selector into existing article hub (all ten languages, actual published catalog only). No sitemap guard changes, false lastmod or hash reset. Offline browser builds have no published models: test first checks honest empty state, then injects an explicitly synthetic option in the test DOM only to exercise real clipboard/PNG client; production acceptance must use real published model. Corrected fieldset test assertions to inspect disabled attribute and actual disabled input; no weakened storage safety. Added intrinsic width constraints for narrow screens. Re-test required.

Firefox first-round evidence additionally showed browser form restoration kept a transient fuel scenario price on reload. Explicitly disable autocomplete for the price and clear it during new-document initialization/pageshow, while preserving stored field records. Existing reload regression remains unchanged. No claim of passed retest.

PR #910 second TEST: sitemap preview, citation PNG and stored-record regressions passed; remaining browser failure is narrow Russian article layout (325px vs 322px maximum) and mobile radio input pointer interception. Added wrapping and intrinsic sizing on localized tool jump links, reference sections and native controls; tap associated real radio label and verify checked state (not forced click). Original 322px ceiling remains; diagnostic output now lists overflowing elements on failure. Reconciled latest main sitemap checkpoint without changing guard or dates. Full retest required.
