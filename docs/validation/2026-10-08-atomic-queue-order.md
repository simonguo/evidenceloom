# Save a queue rearrangement as one durable operation

The previous publication barrier prevented early admission within one frontend lifetime, but queue positions still used separate task updates. An exit between those writes could leave a mixed order on restart.

Desktop normalization and manual rearrangement now use one native `reorder` mutation. Its packet contains the existing protocol version, request ID, collection token and an ordered `expectedHeads` array. Array position specifies queue position starting at one. It contains no task or report bodies. The normal save and confirmation commands accept the new operation; no schema migration is needed.

SQLite validates all captured task heads and advances their revisions in the same transaction as positions and the mutation receipt. Nonqueued tasks and tasks with unconfirmed analysis journals cannot be reordered. Failure rolls back the whole batch. Duplicate execution and confirmation use the original packet/digest binding. Reports and attachment references are not rewritten or pruned by this operation.

The frontend holds admission and overlapping member edits until the transaction is confirmed and all member projections publish together. Those projections retain task incarnation identity and frozen report history, with new native heads. Lost acknowledgements use the existing storage-confirmation control. A definite rejection clears the proposed-order barrier and requires a confirmed reload, allowing normalization to retry with current state. Browser-only persistence retains its existing path.

## Evidence

- Native SQLite regressions verify a complete reorder and idempotent receipt replay, unchanged report content/history/timestamps, stale/nonqueued members, malformed/duplicate heads and an actual reserved-analysis journal.
- A trigger rejects the second position write. Reopening the file database shows both original positions and revisions; the recorded rejection cannot later become a successful duplicate.
- Owned subprocesses exit without unwinding with code 73, once after uncommitted native effects/receipt creation and once after `execute` commits. The parent reopens the WAL database and requires the complete old or complete new order respectively, matching revisions and receipt presence. The uncommitted branch exercises the transaction primitives without the outer `execute` call; it does not simulate a physical power failure or every possible instruction boundary.
- Provider tests cover delayed batch acknowledgement, lost acknowledgement and confirmation, manual rearrangement across remount, and recovery after a definite rejection. Store tests cover member locks, head binding, stale receipts and clear. Protocol tests require a complete batch receipt.
- A production store/actual Rust/SQLite bridge test drops the save acknowledgement after commit and temporarily blocks confirmation. It verifies durable positions, then confirms the same original packet, publishes new heads and observes exactly one write. The normal native worker and attachment integration cases also pass.

## Final checks and limits

- Frontend: 1,096 passed; 13 conditional tests skipped in the normal suite. The two native bridge suites were then enabled and all 12 cases passed. This does not claim execution of the separate remaining conditional corpus case.
- Rust: 319 passed, four explicit fixture/command-entry ignores, with `--test-threads=2`. The ignored crash child is exercised twice by its passing parent test.
- The first unrestricted native run had 318 passes and one timeout in the existing `healthy_same_purpose_chart_requests_overlap_without_superseding` fixture's five-second readiness wait. That test passed independently; the final lower-concurrency suite passed. No timeout or test assertion was weakened. The original timeout remains an unresolved timing observation, not proof of its cause.
- ESLint, TypeScript, cargo fmt, cargo clippy with warnings denied, and the normal desktop frontend build passed.
- The frontend build proof verifies against its frozen inputs/output. All 395 enumerated frontend/native source files match the authoritative checkout. Proof SHA-256: `e8144550e79c8e4e632e0c2e00573a4b8263e78afa2e9dabe23437a65fc9c9ba`. Native test executable SHA-256: `eb72e3b84d47f5ab6abc2097db095626bdf6caf5bbbe0dee6e4333ad80101864`.

The local log/proof directory is `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-atomic-queue`. Tests use fictional inputs and owned temporary databases/processes. No user database, settings, credentials or running application was changed. Tauri IPC/WebView, physical power-loss behavior and multi-window interaction acceptance are not established by these tests. The broader professional-product objective remains open.
