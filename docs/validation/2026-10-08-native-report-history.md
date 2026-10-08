# Native progress preserves unchanged report history

The ordinary task-mutation optimization in `5ae37e2` did not cover production analysis progress. Same-session and attached native runs publish canonical journal projections through separate callbacks in `TaskCenterProvider`.

Both callbacks now compare the captured canonical task with the previous task of the same live incarnation. They reuse only recursively identical, frozen report versions through `shareFrozenReportHistory`. Output capture, fresh task-root identity, native head/collection checks and `adoptRecovery` remain intact. Hydration and a new frontend lifetime can still establish a new report object; the stability assertion begins with frozen canonical projections within one incarnation.

## Current-source verification

The owned checkout was copied from `01e2b50` plus the working changes. A fresh locked Rust test build exercises current native command modules, fictional worker processes and actual SQLite through the production React provider in jsdom. It does not exercise Tauri IPC, Keychain or a real model/provider.

- The first native matrix passed all 18 cases, with no skips.
- After extending the attachment case to include historical reports, the latest full matrix passed 17 cases and failed one ordinary `safe` queue case. That failure is retained below; the overall native matrix is **not green**.
- The two focused history cases pass: a newly started run with existing history, and attachment to a worker that completes while listener acknowledgement is withheld. Both require repeated canonical projections to retain the same saved-version object and preserve its original text.
- A negative comparison removes only the two new callback-sharing blocks in the isolated checkout. Both history cases fail specifically on reference equality while the objects still serialize identically. Candidate source bytes were restored afterward. The focused runs deselect the other 16 cases; these are not counted as passes.
- Type checking and ESLint pass. The final affected frontend suite passes 164 cases, with 12 native-input cases explicitly skipped in that ordinary invocation. The normal desktop frontend build completes; its proof verifies and all 334 frontend source files match the authoritative working tree. Final proof SHA-256: `bfc06b5f3bade0369f56eaadbee23b3dfd2b3425a9b325c0373091df29f0af0c`.

The attachment fixture initially put history on the second stored task. Selecting a task by ID then exposed that legacy null queue-order normalization can admit a different task while normalization writes finish independently. The focused attachment fixture now seeds explicit queue positions before mounting, so it exercises the intended original worker. This does **not** establish a fix for legacy queue-order initialization. Cleanup assertions now use a soft assertion so a fixture-exit failure cannot mask the primary test failure.

## Open native state defect

Follow-up: the [native queue refresh fix](2026-10-08-native-queue-refresh.md) subsequently reproduces three publication races and verifies their correction. The observations below describe this history commit before that native fix; legacy queue-order initialization remains open.

The ordinary `safe` case failed twice in subsequent full runs. Its final SQL journal is `resultState=projected`, `cleanupState=confirmed`, with `appliedSeq=sealedThroughSeq=latestSeq=5`. Runtime observation remains `runtimeGate=vacant`, `journalGate=blocked`, with `analysis_projection_unknown` for that same journal. Both task bodies are completed but the frontend still has a running task after the test's 20-second deadline. No command-error or projection-rejection reply explains the stale blocker.

`Coordinator::refresh` currently reads the bootstrap SQL cut before separately examining and potentially retiring the owner, then applies the earlier cut to the cached runtime gate. That ordering, and concurrent refresh publication, need a deterministic race test before changing the native implementation. This source observation is a hypothesis for the retained trace, not a proven root-cause fix. No native production code is changed by this history commit.

Next work: reproduce the stale gate deterministically, make gate publication respect the observed SQL/native revision, and rerun the complete native matrix. Also cover legacy queue normalization before admission. Do not relax queue gates or declare a result complete to silence the warning.

## Actual browser inspection

The browser connection became available again. Chrome loaded the verified normal static build on an owned ephemeral localhost origin, with an initially empty browser store. The built-in fictional demo was created through its visible UI, without model calls or credentials.

Observed in the real rendered interface:

- Decision and saved-report pages show the conclusion followed by reasons and risks in adjacent cards at the desktop viewport. Technical inspectors are absent from the primary reading view.
- Expanding the saved analyst report, opening technical details and returning to the report preserves the expanded analyst content.
- The Three.js office renders desks and twelve named characters with the fictional completed statuses. Returning through “View decision” opens the report.
- Reloading the final normal build retains the saved fictional task and conclusion. No browser error-level console entries were recorded in this inspected session.

Committed screenshots: [decision brief](assets/2026-10-08-decision-brief.jpg) and [research office](assets/2026-10-08-research-office.jpg). These show fictional data only.

This is Chrome/static-build validation of a completed fictional task, not a live Tauri run, active-animation frame-time measurement, many-version navigation benchmark or analyst acceptance. The demo has one saved version. Narrow viewport behavior was not inspected in this session.

## Local evidence and environment

Owned root: `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn`.

- `artifacts/build.jsonl`, `build.stderr`, `source-inventory.json`: fresh native compiler and initial working-source inventory.
- Native executable SHA-256: `4cd2bf9599a89ed16e32d0cc69c11eeb0fc58716705f2aa20b874b02cb3486b8`.
- `artifacts/`: initial 18-case pass, actual SQL corpus and normal-build logs.
- `artifacts-attachment-history/`, `artifacts-attachment-corrected/`: original setup/assertion failures and retained native traces.
- `artifacts-explicit-order/`: final full native matrix, 17 passes and the retained `safe` failure.
- `artifacts-history-focused/`, `artifacts-history-baseline/`: positive and negative history comparisons, including worker exit records.
- `artifacts/decision-browser-full.jpg`, `office-browser-full.jpg`: actual Chrome screenshots.

Earlier sibling validation/worktree directories disappeared. The new checkout initially omitted root legal resources and compile-time JSON fixtures; those caused two native build failures before the copy was completed. The first frontend build rejected a symlinked dependency directory; dependencies were then materialized in the owned checkout. No guard was disabled, and no failed or missing build output is counted as a pass. User application data, credentials, processes and development build output were not changed.
