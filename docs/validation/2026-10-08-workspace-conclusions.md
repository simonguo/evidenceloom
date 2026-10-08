# Workspace judgments follow confirmed report context

The workspace previously displayed and filtered `task.decision` directly. A native display override could correctly show “Result pending” while the result column still said “Buy”. A failed run's error string also replaced its historical judgment in the result column.

The table and decision filter now share one selector. A current judgment requires completed display status and final report prose. Otherwise, only the newest saved version with final prose can supply a historical judgment, labelled with its own ticker and research date. A newest partial version does not silently fall back to an older complete version. Unknown ratings remain reviewable without being mapped to a directional filter. REVIEW remains distinct from Hold. Current execution errors stay visible in the status column.

The actual workspace passes native display overrides to the filter, so changes to confirmation state are reflected even when task objects remain unchanged. With “all” selected, filtering does not inspect report history; rendered rows remain paginated. This change has no measured latency claim.

## Validation

- Negative comparison against `39fd96e`: the new real-workspace filter case failed as expected. “Buy” returned six tasks instead of the one confirmed current Buy, including pending, unsupported and saved-Sell cases. Candidate files were restored after the bounded run.
- Three bilingual/workflow cases exercise the real Page, table and filter with controlled task-center state, including all nine non-completed display statuses, frozen historical context, partial/unknown reports, error placement, state-only updates and absence of rendered report prose.
- The existing pagination fixture now supplies final prose for its fictional completed Buy/Hold tasks, preserving the 1,001-task filtering/navigation checks under the confirmed-conclusion rule.
- Targeted initial run: **14 tests passed**. Final full frontend run: **1,164 passed, 13 conditional skips**, across 107 passing and two skipped files. Native bridge/acceptance conditional skips were not exercised by this run.
- ESLint and the normal desktop frontend production build, including type checking, passed in the isolated validation checkout.
- Verified the production proof and byte equality of all **355 frontend source/test files** with the authoritative checkout.
- Proof SHA-256: `089499e227090cf9e6d793ead807bc413ec4d8f500f6654c5e591cd2463d109e`.

Artifacts are in the session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-workspace-conclusions` directory. Computer-use inventory returned no browsers/apps and native pipe startup failure, so actual desktop rendering and interaction latency were not observed. No user records, credentials or running processes were modified. Broader professional-product acceptance remains incomplete.
