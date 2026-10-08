# Move restoration preprocessing into the verification worker

At `b5d7f29`, hydration used a verification worker but first ran
`normalizeTaskRuntimeState` over the task batch on the UI thread. That operation
normalizes attachment fields across historical reports as well as runtime state.
Large libraries could therefore block before the worker even received its input.

The pure restoration routine is now separate from the Provider. Hydration asks
the existing worker to restore the captured batch before running the complete
verification pipeline. Ordinary native tasks use this path; the active native
owner remains excluded from display/runtime normalization. Browser hydration
also delegates this step, although browser storage parsing and its earlier
normalization remain synchronous. Other verifier callers retain verification-only
behavior by default.

The submission captures one restoration timestamp. Worker failure uses the same
captured input/time in the inline fallback. Cancellation, timeout, late-reply
handling and worker disposal retain their existing behavior. The queue waits for
hydration and storage authority as before. No SQL, acknowledgement or ownership
protocol was changed.

## Verification

An actual Provider test holds the worker response, asserts that restoration has
not run on submission and the queue has not admitted a task, then runs the real
worker request handler and checks restored state/publication. Worker and fallback
tests check captured input/time and caller-edit isolation. Full-pipeline tests
compare restoration-plus-verification with the previous composition, including
failed/running roles, legacy report creation and retained logs.

The full frontend suite passes 1,135 tests with 13 conditional skips. The two
separately enabled native bridge suites pass 12 cases using production Rust/SQLite
modules and owned fictional workers over JSONL, not live Tauri IPC. Initial lint
and build rejected a `this` alias in the new Worker test double. After correcting
that test-only construction, all 17 Provider recovery tests, lint and the normal
desktop frontend build (including type checking) pass. An earlier new assertion
expected uppercase BUY; the existing canonical value is Buy, and the assertion
was corrected without changing product behavior.

The build proof verifies against current inputs/output. All 403 frontend/native
source files match the authoritative checkout. Proof SHA-256:
`e2222c282d37e5dc396e182f1f1513160e0f59a631da86638b1da7e0c860b932`.

## Bounded synchronous-work observation

A synthetic library contains 100 fictional tasks with eight saved versions each,
20,613,111 serialized ASCII bytes. A held test Worker performs a structured clone
on postMessage; no verification executes during this measurement. The baseline
submits the synchronously normalized batch, while the candidate submits the raw
batch with restoration requested. Both include capture and simulated transfer
copying; requests are cancelled immediately after timing to dispose their worker.

Eight interleaved baseline/candidate samples discard the first of each variant.
The remaining three per-variant samples have medians of 1,584.438 ms before and
58.847 ms after. This measures synchronous submission only, not actual Worker
startup, validation completion, database/IPC latency, rendering or total app
startup. The first benchmark harness exceeded Vitest's default five-second test
timeout; the final harness uses a 30-second budget for the complete eight-sample
experiment. No production timeout changed. Both logs and samples are retained.

The temporary benchmark was removed from build inputs. Logs, scripts, samples
and proof metadata are under the owned local directory
`/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-background-restore`.

Browser/app inventory was empty with a native-pipe startup error. Actual Worker
execution and responsiveness in the desktop WebView remain unverified for this
change. The UI thread still parses/captures native responses and initializes task
authority, and fallback verification remains synchronous. User data, settings,
credentials and running application processes were untouched.
