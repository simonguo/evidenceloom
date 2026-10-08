# Stable report history during desktop progress updates

Local desktop task-mutation updates copied an already detached, deeply frozen predecessor before transformation, then detached the resulting projection again. Even unchanged historical reports acquired new objects on every update in that path. That invalidated reading memoization and the report's disclosure session while the reader was inspecting an older saved run.

Production analysis progress uses separate native-journal publication callbacks. This change and its benchmark did not cover that path; the [native-history validation](2026-10-08-native-report-history.md) wires history sharing into those callbacks separately. The projection benchmark must not be described as a measurement of actual analysis-journal progress or whole-app latency.

Update transforms now receive the existing store-owned frozen predecessor. Their output is still detached and frozen. A complete recursive comparison can then reuse identical frozen report versions. IDs and claimed hashes are not sufficient: text, metadata, attachments, extensions and object key order must all match. Only a fully frozen prior history is eligible. Changed or added versions remain new. Every task projection retains a fresh root, including no-op updates, because task-action bindings distinguish causal revisions.

All existing transform validation, output capture, SQL requests, acknowledgements, stale-action rejection and run ownership remain in place. This is not a validation bypass or an in-place task update.

## Verification

- 164 desktop-store, recovery and report-panel cases passed; 11 cases requiring native executable/corpus inputs were explicitly skipped.
- After adding the mutable-array guard, all 51 affected store/history/panel cases passed again. New cases check deep freezing, changed text and attachments despite identical IDs, metadata and extension changes, key-order preservation, task separation, appended versions, no-op revision identity and stale predecessor rejection.
- A real component test renders the store's projections, expands a historical analyst group, applies a progress update and verifies that the same DOM node and text remain expanded. It does not assert native SQL publication. The first version of the test assumed a bullet in the fixture; it was corrected to use explicit fixture text before the final pass.
- Type checking, ESLint and `git diff --check` passed. The normal desktop frontend build completed in the isolated validation checkout and its proof verified; the candidate frontend source tree matched the authoritative checkout.

## Bounded measurement

An alternating baseline/candidate Node benchmark uses the actual `DesktopTaskMutations` class, a 2,479,114-byte fictional task containing 20 saved versions, and 20 projection updates per sample. After one warmup pair, four retained samples per variant produced medians of **249.661 ms before and 120.675 ms after** (about 52% less time for this phase). Final serialized bodies were identical. All 20 candidate updates retained the unchanged history array; baseline updates retained none.

The measurement excludes transform validation, IPC serialization, SQL, React/Markdown and WebView latency. It does not establish a 52% improvement in application navigation or total analysis-update latency. Native transport and visual acceptance remain open.

Local benchmark, candidate hashes and verified build receipt: `evidenceloom-validation/desktop-acceptance-package/root-progress-history-20261008-f8e78ff`. The baseline is commit `f8e78ff`; candidate files were measured before this commit. No user database, credentials, running processes or authoritative development build output were changed.

Artifact availability update: that sibling validation directory subsequently disappeared. The numbers above remain a record of the original observation; its raw artifacts cannot currently be reinspected. The linked native-history work uses a new owned temporary checkout and does not treat the missing artifacts as current verification.
