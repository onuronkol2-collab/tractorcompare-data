# Cross-feature quality boundaries — 2026-12-01

DEVAM only, no TEST, release, schema/data write, photo upload or new PR/ref/CI. Production base e7d59a9a14e4baea47a705d97aea9eafb89f480a.

- Public catalogue read-only snapshot: 12,064 visible spec rows, all dated, zero future-dated, HTTP or credential-like URLs. Earlier code accepted malformed/future timestamps in some evidence and power paths. Shared UTC timestamp validation for explicitly zoned REST/PostgreSQL records; require technical HTTPS without credentials or non-default port. Existing manufacturer host and exact-source gates unchanged. Generic website URLs unchanged. Whole-site digest/sitemap impact still requires TEST.
- Equipment screen: sparse/incomplete numerical arrays fail closed; maintenance history does not silently preserve sparse records. Not a physical or safety compatibility certificate.
- Purchase reviews: separate the existing 262,144-byte local record-array cap from exact v1 envelope overhead. Preserve previous valid file format and record count. Export errors handled; old asynchronous file errors cannot replace newer status, oversized imports can be retried. Recheck original record snapshot after confirmation. Not atomic cross-tab storage.
- Shared field scenarios: private fragment excluded on wrong routes and before canonical slash normalization. Marker queries remain scoped to the farm-cost route. Existing consent and auth checks preserved; no provider configuration changed.

Regressions prepared, not run. Existing photo coverage report and pending source/identity questions remain open; no newly approved photo. Reconcile current main and active PRs before authorized TEST, verify actual rendering, all locale and live boundaries, export/import, comparison, source integrity, privacy and release protections.
