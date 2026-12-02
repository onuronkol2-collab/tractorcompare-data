# Catalogue draft prioritization and IMT manufacturer review — 2026-12-01

DEVAM only; read-only Supabase audit, manufacturer page review and preparation. No database write, model promotion, public page generation, new CI or publication. Base main: `e7d59a9a14e4baea47a705d97aea9eafb89f480a`.

## All 627 draft rows

The read-only aggregate joined each draft to its specification rows and linked data_sources. Screening requires a present canonical key, nonblank evidence, a non-future verification date and an existing HTTPS source URL. It does not prove exact OEM provenance, current technical correctness, rights, completeness, current availability or release eligibility.

| Screening bucket | Drafts |
|---|---:|
| No technical rows | 63 |
| Technical rows but none meet linked-field screening | 416 |
| Some rows meet screening | 77 |
| Every technical row meets screening | 71 |
| Total | 627 |

57 of the 71 have at least five technical rows. Of these, 52 have no published same-brand/name match by trimmed case-insensitive exact name, and five have a same-name match with differing configuration/year/market. No strict exact published identity match was found using those equality conditions; similar aliases still need review. No automatic merges, deletions or publication.

| Brand | Priority review count |
|---|---:|
| Başak Traktör | 20 |
| IMT | 7 |
| Valtra | 6 |
| Lindner | 5 |
| New Holland | 5 |
| JCB | 3 |
| Solis | 3 |
| Bobcat | 2 |
| McCormick | 2 |
| PREET | 2 |
| ArmaTrac | 1 |
| Deutz-Fahr | 1 |
| Total | 57 |

Published 495, archived 22. 287 published rows have missing/nonpositive summary horsepower; 484 have no model year. Among missing-summary rows there are 74 engine maximum kW rows, 45 rated kW rows, 31 source-labelled power-range rows, 21 PTO hp rows and additional categories. These counts overlap by model and are not direct summary HP candidates. Keep max, rated, boosted, PTO, gross, ranges, HP/PS/kW, measurement conditions and standards distinct. No inferred year.

## IMT — seven original manufacturer HTML tables

The seven official product pages were retrieved via web source review on 1 December (cached source crawls reported about three months earlier, not proof of a new manufacturer update). Current catalogue has seven IMT drafts, zero published, with 129 technical rows reviewed against the model-specific tables. A field-level conflict can block a row even if every source metadata field is filled.

| Model | OEM stated hp (rating standard unspecified) | Drive | Gear count | PTO speed (rpm) | Listed lift force (kgf; measurement point unspecified) | Technical rows in draft |
|---|---:|---|---|---|---:|---:|
| 539.2 DI | 47 | 2WD | 8F/2R | 540 | 1100 | 18 |
| 539.3 DI | 47 | 2WD | 8F/2R | 540 | 1100 | 21 |
| 549.3 DI | 47 | 4WD | 8F/2R | 540 | 1700 | 22 |
| 549M OS | 47 | 4WD | 8F/2R | 540 | 1700 | 14 |
| 565.2 DI | 63 | 4WD | 8F/2R | 540 | 2050 | 22 |
| 577M HVAC | 75 | 4WD | 12F/4R | 540/750 | 2400 | 16 |
| 587M HVAC | 80 | 4WD | 12F/4R | 540 | 2400 | 16 |

Sources (specific model technical tables, not generic marketing descriptions):
- [IMT 539.2-DI](https://imttractors.com/products/IMT-539.2-DI.php)
- [IMT 539.3-DI](https://imttractors.com/products/IMT-539.3-DI.php)
- [IMT 549.3-DI](https://imttractors.com/products/IMT-549.3-DI.php)
- [IMT 549M-OS](https://imttractors.com/products/IMT-549M-OS.php)
- [IMT 565.2-DI](https://imttractors.com/products/IMT-565.2-DI.php)
- [IMT 577M-HVAC](https://imttractors.com/products/IMT-577M-HVAC.php)
- [IMT 587M-HVAC](https://imttractors.com/products/IMT-587M-HVAC.php)

Holds and review notes:
- 539.2 DI: model table describes drum brakes, generic feature block describes oil-immersed brakes. Do not add a brake value until source ambiguity is addressed. Rear ballast table field is malformed; no rear ballast inference. ROPS is not certified from a marketing page.
- 539.3 DI: on re-reading the exact manufacturer page, the model-specific table lists rear weight as "No" and brakes as drum brakes. No explicit conflicting brake description was identified on this page. The prior note incorrectly carried the 539.2 DI malformed rear-weight field and conflicting brake description into 539.3 DI. Do not interpret absence of rear ballast as zero tractor mass; optional ROPS wording does not establish certification.
- 549.3 DI: model-specific table supports 4WD, 8F/2R, 47 hp; spool-valve type double does not establish outlet count. Ballast equipment not necessarily standard.
- 549M OS: opening marketing prose describes synchromesh, while specific gearbox table describes partial constant mesh. Keep transmission type on hold pending exact manufacturer confirmation; 8F/2R is independently stated in the table.
- 565.2 DI: model-specific Stage II description, 4WD, planetary final drive and listed lift force retained with context. No assumption about universal legal sale or ROPS.
- 577M HVAC / 587M HVAC: table distinguishes independent PTO 540/750 versus live PTO 540. Do not generalize from family-wide promotional language; seat belt and cab are not certification of ROPS or safety compliance.
- All seven: manufacturer-advertised hp is not a measured rated-power result; no rated rpm/standard supplied. Lift force remains kgf, not a mass or 610 mm measured capacity. Global catalogue listing does not establish actual local approval/availability. No model year inferred; no rights to reuse product photos inferred.

## Code preparation

Seven exact model URLs added to the existing manufacturer-document allowlist under IMT only. Existing dated evidence, provenance, HTTPS and URL validation remain required. Arbitrary paths, sibling brands, alternate ports and missing evidence are covered by negative regression sources. This prepares citation rendering for future legitimately published data, not source-fact approval. Three exact-key equipment labels (air compressor, exhaust orientation, hydraulic oil pipe kit) are prepared in all ten locales; the read-only query found no published rows using these three canonical keys, 11 IMT draft rows use them. No values/measurement or source wording rewritten. Tests are prepared and not executed.

Before any TEST/data release: reconcile the five same-name priority cases, re-check the actual OEM table and all source-linked fields for selected models, resolve/omit disputed rows, verify source type and exact identity, follow protected catalogue path; test all ten locales, source display, canonical/hreflang, sitemap digest and live acceptance. Keep the other 570 drafts in appropriate review/research buckets. No publication is implied by prioritization.
