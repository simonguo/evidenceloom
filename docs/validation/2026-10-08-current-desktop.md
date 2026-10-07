# Current desktop integration acceptance

Source: `302e2d9af5b8ac19e1be0c3ad3b5cf8274886683`. The [machine record](2026-10-08-current-desktop.json) binds this source and retained local evidence; this document does not certify later changes.

A fresh, unsigned x86_64 macOS acceptance app was built from current sources with `scripts/build_desktop_acceptance.py`, then executed once using `scripts/run_desktop_acceptance.py`. The build took 330.6 seconds and exited 0. Both the frontend and native code were compiled into the app. The run used its own database, in-memory credentials and fictional workers. User settings, database and provider keys were not used.

All 13 driver stages passed through the actual WebView and Tauri IPC:

- Save settings and test the fictional model adapter.
- Start task A, queue B, stop A, then complete B and read its saved report.
- Start C and queue D; reload the WebView while C remains active.
- Restore B's exact saved report, attach to C and stop it; complete D and read its saved report.
- Confirm all four task/journal projections and finish.

The independent read-only SQL audit found four tasks/journals, two completed reports, two cancelled tasks, and matching applied/sealed sequences. All four journals recorded confirmed cleanup and projected results. Native task accounting recorded 186 accepted and 186 joined tasks, zero pending tasks and no panic. The original app exited 0 without launcher intervention; its stdout and stderr were empty. A subsequent process-table observation found no original process-group or owned executable-path matches.

This is integration evidence for the current code, not a new performance improvement. The 14.6-second launcher observation covers the whole scripted lifecycle and auditing; it is not startup or report-render latency. Four fictional tasks and two short reports do not establish responsiveness with a large research history. DOM assertions were made by the compiled driver; a separate attempt to inspect the UI missed the automatically closed window. No screenshot or manual UI acceptance is claimed.

Earlier native report-latency and storage benchmarks remain separate observations under local artifact directories `root-native-report-latency-01` and `root-storage-performance-01`. They must not be relabeled as current-source measurements. Representative long-history WebView profiling, live research quality, installation/upgrades and supported-platform acceptance remain open.
