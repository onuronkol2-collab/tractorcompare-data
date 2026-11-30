# Photo research trigger and busy-provider recovery — 30 November 2026

## Verified incident

[Research run 46485629583](https://github.com/onuronkol2-collab/tractorcompare-data/actions/runs/46485629583)
ran on the protected `#875` push, SHA `d80eaf6523e23041fe3235796eff8bb31178f934`, attempt 1.
The workflow and JavaScript mode resolver admitted `push`, while both private
Python entrypoints admitted only `schedule` and `workflow_dispatch`. Their
`ValueError` therefore occurred before login or Storage access. Credentials,
licensing and quota were not established causes of those two failures.

Public research artifact `15407759339` independently records one Başak search
error, `cirrussearch-too-busy-error`. The full published-model cross-check
correctly rejected that incomplete source report. Wikimedia's own
[CirrusSearch messages](https://github.com/wikimedia/mediawiki-extensions-CirrusSearch/blob/master/i18n/en.json)
describe this code as a busy search service that should be tried later.
Finna cooldown and a Library of Congress timeout were separate partial outcomes.

## Repair

- Retire the used one-time push trigger. Scheduled and explicitly dispatched main
  runs remain the only execution routes; do not spoof `GITHUB_EVENT_NAME`.
- Run a no-network context/mode preflight before credential-bearing steps or
  provider work. Both private entrypoints reuse its repository, main-ref,
  supported-event, first-attempt and serialized-lane checks. The sync entrypoint
  now also checks the lane already required by this workflow and recovery.
- Treat the observed CirrusSearch busy code as a 503-equivalent cooldown while
  retaining the API code in diagnostics. Standalone callers retain the existing
  bounded retry/Retry-After policy. The shared lane persists its existing minimum
  24-hour pause after one attempt; later callers cannot spend another request
  during that pause. Partial source results never become a complete success.

No catalogue, licence approval, public image, secret, Storage policy, source
allowlist, budget cap, or publishing permission is changed by this repair.

## Recovery contract

The failed run retained checkpoint artifact `15409966702`
(`tractorvs-shared-photo-state`, digest
`17c0ff573867ad70650e1d9e8b7a7264d8d2386037c0433e461a45039e472e8c`).
The restore selector deliberately continues to recognize this historical push
run. Retiring new pushes must not discard its reservations or select an older
checkpoint. Private backup remains unverified for that failed run.

After the repair passes its scoped TEST and protected release, use a **new**
authorized `workflow_dispatch` run, mode `research`, in the existing serialized
lane. Do not rerun attempt 2, reset a cooldown, bootstrap over existing state, or
restore an older checkpoint. Any continuing source limitation remains explicit.
Research success alone never authorizes or proves photo publication.

## Verification status

Focused local verification on 30 November 2026 passed:

- Node `v24.22.3`: 22/22 tests across `photo-research-run-mode`,
  `photo-commons-http` and `photo-shared-http-integration`.
- Python `3.12.14`: 6/6 preflight and real-entrypoint boundary fixtures.
- PyYAML `6.0.3`: all three photo workflow files parse with the required
  trigger and job structure. The repository CI retains its pinned runtime and
  dependency versions; local checks do not replace those mandatory checks.
- `git diff --check`: passed.

The regression cases establish these fixture-level behaviors:

- Actual private entrypoints reject push, repeated attempts and a missing lane
  before login, while supported events reach a mocked login boundary.
- Preflight rejects invalid modes before checkpoint/provider work.
- The retired push mode is rejected and historical push checkpoints stay eligible.
- Busy search responses respect bounded retries and long Retry-After values;
  shared callers persist and reuse the existing cooldown without extra requests.

Required next evidence is the mandatory current-SHA repository gates, protected
publication and the resulting real research run. These local fixtures do not
prove provider availability, private archive access or photo publication.
