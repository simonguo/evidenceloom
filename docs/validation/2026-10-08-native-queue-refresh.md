# Native queue refresh publishes a consistent observation

This follows the stale queue blocker reproduced during the [native report-history validation](2026-10-08-native-report-history.md). A completed SQL journal could remain blocked in the runtime cache, leaving the frontend with a running task and preventing the next queued analysis from starting.

## Change

`Coordinator::refresh` now uses one SQL bootstrap cut for both owner retirement and journal-gate publication. Previously, a separate, later `current` read could retire an owner while the earlier bootstrap cut still published its pending-projection blocker.

The refresh captures the coordinator revision before reading SQL and checks it while publishing under the coordinator lock. If another operation changed the revision, it retries with a new cut, up to three attempts. Continued changes return the existing `analysis_observation_changed` error. SQL reads do not hold the coordinator lock. Owner retirement and gate publication occur together, with one revision increment.

This preserves the existing cleanup, binding, sealed-cursor and blocker requirements. It does not clear real interrupted journals, treat a completed task body as authoritative, or weaken queue admission.

## Deterministic regression evidence

Three new tests control the timing immediately after a real SQLite bootstrap cut is read:

1. An older blocked cut arrives after the final projection published a ready state. The gate must remain ready and the next run must be admissible.
2. An older ready cut arrives after a new owner was admitted. The new owner's blocker must remain present.
3. The final projection commits between the bootstrap read and publication, without a newer runtime observation. The older cut must retain its owner; the next fresh cut retires it and opens the gate.

With the original runtime implementation, all three tests fail. With this change, all three pass. Tests use owned SQLite fixtures, bounded synchronization and joined threads.

## Verification

The isolated checkout contains `67afbcb` plus this change. The 396 enumerated native source, Cargo/build/config, contract and frontend source files match the authoritative checkout byte for byte, including the new test module.

- Focused regressions: 3 passed; original implementation: 3 failed.
- Full default Rust suite: 313 passed, 3 existing fixture/command-entry tests ignored, no failures.
- Formatting and strict all-target Clippy: passed.
- Actual SQL wire corpus: passed before each native matrix.
- Two consecutive complete native matrices: each passed all 18 cases, with no skips. These cover the production React provider, Rust command modules, owned worker processes and SQLite, including consecutive runs and attachment/history cases.

The tested native executable SHA-256 is `ff0c1558e4edb931c9ea183f28d14af057fdfe07c2fb45ad8e9d58c1796d2f25`. The frontend source is unchanged from the preceding report-history commit; its normal build was not repeated for this native-only change.

These local checks do not exercise live Tauri IPC, OS credentials, real model/data providers, Windows or packaged desktop UI. Two passing timing-dependent matrices do not establish absence of all concurrency defects; the controlled regressions establish the specific publication failures addressed here. Legacy null queue-order initialization remains a separate open issue. The broader product objective remains open.

Subsequent work: the [queue publication fix](2026-10-08-queue-order-publication.md) addresses the legacy initialization race within a frontend lifetime and records its separate crash/restart limitation.

## Local evidence

Owned root: `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-refresh`.

- `baseline.log`, `candidate-focused.log`: controlled negative and positive comparisons.
- `rust-full.log`, `clippy.log`, `build.jsonl`, `build.stderr`: native checks and current executable provenance.
- `source-inventory.json`: compared file hashes, with no mismatches.
- `native-refresh-1/`, `native-refresh-2/`: SQL corpus, matrix results and owned fixture traces.

These temporary artifacts may be removed by the environment; this document records the observed counts and scope. User application data, credentials, running processes and development build output were not changed.
