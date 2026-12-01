# Technical-record traceability and comparison quality — 1 December 2026

## Scope and rationale

Prepared in DEVAM on the existing 171-file SEO/GEO/AEO candidate. Source inspection found that generic direct answers and farm-advisor facts could skip a second unsupported public row with the same meaning and present a remaining value as settled. This is not evidence of an observed live incident. The changes address that ambiguity at the display/answer layer, without editing original catalogue records, inventing measurements or widening manufacturer-source allowlists.

- The exact source-bearing technical record now supplies the displayed check date and a unique local anchor. All ten locales use translated labels and UTC calendar formatting. The date describes the stored record verification, not the document publication date or a new verification.
- A missing, invalid, duplicate, contradictory or unsupported row in a matching technical field blocks that field's short answer and nominal snippet. Other independently supported fields remain usable. The new kW rules also inspect normalized alias keys; an unrecognized spelling/context is not silently ignored.
- The Farm Advisor preserves original measurement context, recorded RPM, source and record anchor, while retaining its existing non-certification warning. Explicit equivalent lift and width keys are included in ambiguity detection. No change to the ranking algorithm, price model, equipment-fit claims or private data. Payload growth requires measuring the built pages during TEST.
- The interactive and server-rendered comparison use the same measurement-condition warning for explicit engine, torque, PTO, dimensions and hydraulic keys. Missing versus supplied RPM is a difference. Transmission warning rules include normalized gear keys and keep RPM separate from transmission configuration.
- Comparison rows collapse only identical presentation records using a linear pass. Missing and known measurement conditions remain separately visible, as do distinct sources, RPM and warnings.
- Existing positive LS J27 synthetic fixtures now use explicit zoned timestamps; date-only input remains invalid. Additional synthetic negative cases and ten-locale real IMPULS browser acceptance have been authored, not run.

## Required TEST verification

Reconcile exact candidate with current main and concurrent pull requests. Run the existing protected test/release sequence, source and comparison fixtures, full typecheck/build, locale and mobile checks. Inspect the real published record anchors and source links in all ten locales, keyboard navigation and canonical URLs. Verify comparison rows and CSV retain source conditions, and ensure added context does not exceed the current performance budgets. A stricter evidence gate may reduce the number of short-answer/farm-advisor facts for ambiguous records; do not interpret this as deleted catalogue data or silently relax the guard.

The current DEVAM does not run tests, build, workflows, indexing notifications, database writes or deploys. No claim is made about current live behavior, new ranking or traffic, new independent source verification, or production readiness.
