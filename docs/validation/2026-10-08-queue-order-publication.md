# Preserve queue order while desktop positions are being saved

Legacy queued tasks can have null queue positions. The controller assigns positions on startup, but desktop task writes confirm and publish independently. A later task could publish its numeric position before an earlier task and become the next admission candidate. Admission could also capture a task while its position update was still pending.

The controller now captures the intended order before sending those updates. Scheduling waits until all affected queued entries publish the intended positions. The queue list uses that captured order during partial publication, so positions do not jump as acknowledgements arrive. The same barrier covers manual rearrangement; another rearrangement waits for the current one to finish. New queue positions never move the sequence counter backward.

The plan retains only IDs, creation/queue timestamps and positions, not report bodies. Deleted/cancelled tasks and subsequent queue entries no longer participate in the old batch. Native storage confirmation and admission authority remain unchanged; an unconfirmed save uses the existing storage confirmation control.

## Verification

Source: `74a67fa` plus this frontend change, tested in the owned isolated checkout.

- A production-provider regression delays the first task's save while the second task publishes. It requires zero admission requests, stable visible positions, and no extra writes when rearrangement is attempted during that delay. After release, the first admission must target the original first task.
- A second provider regression loses save acknowledgement, simulates late commits of the original packets and clicks the rendered storage-confirmation button. It requires no early admission, the correct first task after confirmation, and no duplicate saves.
- A controller test rearranges a paused queue, then permits execution and verifies that the selected first task starts.
- Before the fix, the delayed-save regression timed out under the original controller; the unknown-save regression passed. The timeout is retained as a failed baseline observation, not counted as an assertion-specific failure. Both pass after the fix.
- The complete frontend suite passed 1,080 tests, with 12 conditional native-input tests skipped. Final type checking and ESLint passed; an initial fixture generic type error was corrected before final type checking.
- The actual native SQL corpus and all 18 native integration cases passed. The attachment/history fixture now leaves legacy positions null and explicitly requires the original first task to own the native worker. It no longer seeds explicit positions to avoid initialization timing.
- The normal desktop frontend build passed and its proof verified. All 396 enumerated frontend/native source, contract and native build/config files match the authoritative checkout. Proof SHA-256: `594eb47918d8bbead3aab1de557b60ecc0df885c11c186926f4e8d1408b13ec4`.

The first build invocation used the system Python and failed the proof gate. The successful invocation selected the project's Python 3.10 environment; no gate was disabled. Source builds ran outside the user's development output.

## Scope and remaining work

This verifies ordering through independent confirmations within one frontend lifetime. Position writes remain individual task mutations, not an atomic batch. Crash/restart midway through a partial rearrangement or legacy normalization is not proven to retain the original intended batch order. Durable batch ordering remains open.

Native integration uses production React in jsdom, Rust command modules, SQLite and owned worker processes. It does not exercise Tauri IPC, OS credentials, real providers or a rendered desktop window. This change does not establish live-animation performance, report-switch latency or the broader professional-product acceptance criteria.

Local evidence root: `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-queue-order`. It contains `frontend-full.log`, both frontend build logs, `build-verification.json`, and the native corpus, matrix and fixture traces under `native/`. Temporary artifacts can be removed by the environment.

Follow-up: the [atomic queue-order change](2026-10-08-atomic-queue-order.md) replaces individual desktop position writes with one transaction and records rollback, process-exit and original-packet confirmation evidence. The preceding results describe the earlier implementation.
