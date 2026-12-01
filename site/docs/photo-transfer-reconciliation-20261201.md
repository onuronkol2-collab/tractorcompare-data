# Archived photo transfer reconciliation — 2026-12-01

DEVAM, read-only evidence. Baseline main: `e7d59a9a14e4baea47a705d97aea9eafb89f480a` (release #913). No new photo upload, approval, candidate workflow, live test or rights change.

## Already present in current main

Both original review-only transfer workflows completed successfully on 29 November:
- PR #844, run [46235233496](https://github.com/onuronkol2-collab/tractorcompare-data/actions/runs/46235233496): six source-photo IDs, 16 derivatives.
- PR #838, run [46227994201](https://github.com/onuronkol2-collab/tractorcompare-data/actions/runs/46227994201): three source-photo IDs, nine derivatives.

All 25 successful job logs contained PUBLIC_PHOTO_META with exact Git blob SHA and file bytes. Each file name, Git blob SHA and byte size matched the public tractor image entry in the complete current main tree. All nine IDs also occur in the existing photo registry source files.

| Review PR | Source photo ID | Exact matched derivative widths |
|---|---|---|
| 844 | yanmar-ef-series-judgefloro-pangasinan-01 | 480, 960, 1920 |
| 844 | yanmar-ef-series-judgefloro-pangasinan-02 | 480, 960, 1920 |
| 844 | sonalika-worldtrac-90-rx-faridzaaroura | 480 |
| 844 | belarus-1025-dgolnik-archive | 480, 960, 1920 |
| 844 | solis-s90-shuttle-xl-rops-marcelx42-2023 | 480, 960, 1920 |
| 844 | solis-s90-shuttle-xl-cabin-marcelx42-2025-dsc07324 | 480, 960, 1920 |
| 838 | sonalika-di30-baagban-rx-front-tagooty-2024 | 480, 960, 1920 |
| 838 | sonalika-di30-baagban-rx-side-tagooty-2024 | 480, 960, 1920 |
| 838 | valtra-n155-eko-las-zwiadowca21-2025 | 480, 960, 1920 |

Conclusion: do not merge the transfer-only PRs or reacquire these bytes as new catalogue additions. The transfer objectives are already satisfied in the current source tree. Retain the source attribution, license, model/representative scope and existing no-upscale limits. Do not infer a 960/1920 derivative for the 480-only source. This is not a new live image HTTP or visual identity audit. Do not close any distinct outstanding rights or live acceptance question on this evidence alone.

The earlier registry coverage snapshot (250/495 matched model records) is not increased by counting these existing bytes again. Fresh catalogue and live coverage still need separate evidence.
