# Desktop integration after report and rendering changes

Validated source: `c7277762fcb23a7e66eefa8588f7a3ef62ca599c`.

The isolated macOS Intel application was freshly built and run on an Apple Silicon host. This checks the accumulated report loading, background verification, navigation, office batching and browser-storage source in the desktop build. The runtime scenario exercises reports and task recovery; it does not exercise every included change.

## Observed desktop behavior

The original owned launcher completed with exit code 0 without intervention. All thirteen driver stages passed:

1. Renderer ready and settings saved.
2. Task A started, B queued, A stopped, and B's report saved and rendered.
3. Task C started and D queued.
4. WebView reloaded; B's saved report and metrics restored from their own version.
5. Task C stopped; D completed and its saved report rendered.
6. Driver completed and the application exited normally.

The report checks open the actual report controls and technical-details view. They compare visible prose and saved-version metrics, verify report identity against the native journal, and require the background verifier to execute in a worker. These are automated in-app observations, not an external analyst assessment or a manual visual review.

The independent SQLite audit found four journals and two saved reports. All four journals had confirmed cleanup and projected results, with the applied, sealed and latest sequence numbers equal. The native shutdown record reported 164 accepted and 164 joined tasks, zero pending tasks, no task panic, and joined heartbeat, watchdog and cleanup workers. A subsequent process inventory found neither the original application PID nor its process group nor an exact executable-path match.

## Evidence and reproduction

Local evidence directory: `root-desktop-integration-20261008-1130` under the workspace's separate `evidenceloom-validation/desktop-acceptance-package` directory. It contains the original build/launch streams and exit results, launch grant, driver observations, raw shutdown record, independent SQL audit and `native-results.json`.

- Builder output proof SHA-256: `025c533cd7e9cbfaf49673650b10e7a0201c7f24129b6b4d8a8c97dcd684bd70`.
- Owned session: `d7b493b9f3cdef575ad7fe73a365724b`.
- Nine frontend source/test files changed since `8dd72a7` were byte-compared with the isolated build source after execution. The authoritative working tree was still clean.
- Reproduction uses `scripts/build_desktop_acceptance.py` with a fresh work root, then `scripts/run_desktop_acceptance.py` with its proof-bound one-attempt grant. Preserve the original launch process handle and inspect the terminal, shutdown and SQL records; a checkpoint file alone does not establish successful cleanup.

## Remaining coverage

The latest normal frontend checks passed 1,024 tests with 11 explicit skips, plus type checking, lint and the verified normal desktop frontend build. Separate local comparisons establish saved-byte equality for storage optimization and geometry/material/transform equality for office batching.

This desktop run does **not** establish Three.js appearance or GPU frame rate, multi-version tab selection in a native WebView, browser local-storage timing, Windows compatibility, clean installation, real-provider research quality or analyst acceptance. Browser automation remained unavailable due to its request-header policy service; the attempted native window lookup did not acquire a running application, so no screenshot or manual visual result is claimed. These gaps remain open rather than being inferred from a successful build or the thirteen-stage scenario.
