# Avoid repeated historical-report copies during progress reduction

At `0811479`, `reduceJournalPage` copied the entire task at entry, copied its
already detached history again, and copied that history a third time when
returning the result. Every journal page incurred this cost while the reader
could be inspecting a report. Historical reports cannot change in this reducer.

The reducer now retains the deeply frozen history from its synchronous entry
capture. Final capture includes only reduced live fields and new versions; the
returned task combines those with the captured history in a frozen array and a
fresh frozen root. Caller-owned objects are never reused. All existing research
verification and the native projection/acknowledgement protocol remain in place.

## Correctness checks

A new regression edits the caller's old report text and instrument and empties
its history immediately after invoking the reducer. The result must retain the
original history, including omitted legacy review fields, append the completed
version, deeply freeze both old/new report data and logs, and preserve the
history through the following worker-outcome page.

The final full frontend suite passes 1,109 tests with 13 conditional skips.
Separately enabling both native bridge suites passes all 12 cases, using actual
production Rust/SQLite modules and owned fictional workers over JSONL. This is
not a live Tauri IPC/WebView run. ESLint and the normal desktop frontend build,
including type checking, pass in the isolated checkout.

The build proof verifies against its current inputs/output. All 402 tracked
frontend/native source files match the authoritative checkout. Proof SHA-256:
`d0e6719eb020c9c5e1999891ec4c188e1a76abdd802b755e889541a4425dac8d`.
The unchanged native bridge executable SHA-256 is
`eb72e3b84d47f5ab6abc2097db095626bdf6caf5bbbe0dee6e4333ad80101864`.

## Bounded performance observation

An isolated Vitest/Node workload reduces one progress event with forty fictional
historical reports. The serialized task is 9,140,319 ASCII bytes (about 8.72 MiB).
Four separate processes run baseline/candidate/candidate/baseline, six samples
each, excluding each process's first sample. Each sample checks that all retained
versions remain equal after reduction; assertion time is outside the measurement.

The ten retained samples per variant have these medians:

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Reducer call through promise resolution | 67.108 ms | 22.256 ms |
| Initial synchronous call before returning its promise | 44.217 ms | 21.990 ms |

These timings exclude IPC, parsing native replies, projection publication,
React, Markdown and rendering. They demonstrate reduced duplicate copying for
this workload, not whole-application responsiveness. An initial capture still
scales with complete history size. Browser/app inventory returned empty with a
native-pipe startup error; actual desktop latency and visual acceptance remain
open. The benchmark file was removed from build inputs and retained with samples,
logs and proof metadata under the owned local directory
`/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-journal-history-capture`.
User data, settings, credentials and running application processes were untouched.
