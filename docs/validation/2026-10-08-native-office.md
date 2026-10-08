# Research-office controls in the actual desktop WebView

Base: `4d7ca2c`, with the four candidate source files fingerprinted before building. The commit containing this record preserves those exact implementation/test bytes. This change extends the private acceptance driver and fictional sidecar; it does not add test controls to the shipping entry.

## Added acceptance behavior

The isolated sidecar now emits an explicit working Market Analyst and then its completed status, alongside the same frozen fictional report and metrics. After the existing report/recovery checks, the driver navigates through the application's office link and uses its real controls. Before the final `complete` attestation it requires:

- A WebGL2 context that is not lost, a nonzero canvas, a linked current shader program and no observed GL error.
- Twelve workstation buttons and an enabled Market Analyst labeled delivered.
- The delivered role's report opening in the real dialog with the expected fictional text.
- The identical canvas element remaining connected after changing tasks.
- The pause preference surviving that change, and list mode surviving a further task change.
- A return to the saved report and its original version/metrics checks.

These checks are necessary to reach `complete` in the frozen driver. They are not a screenshot comparison or GPU frame-rate measurement. The office is inspected after the fictional runs complete; animated working-role behavior during an active native run is not established here.

## Actual execution

A fresh isolated macOS Intel build on the Apple Silicon host completed in 355.575 seconds. Its original owned launcher exited successfully without intervention in 16.510 seconds. All thirteen stage attestations passed, including final completion after the office checks.

The independent SQLite audit found four journals and two saved reports. Every journal had confirmed cleanup and projected results, with applied, sealed and latest sequence numbers equal. Native shutdown recorded 168 accepted and 168 joined tasks, zero pending tasks and no panic. Heartbeat, watchdog and cleanup workers were joined. A subsequent process inventory found neither the original application PID/group nor an exact executable-path match.

- Session: `e9c275667921f00b2e07e35d185b956b`.
- Builder output proof SHA-256: `c247df293d53c4c3423f846f6ce94a1fad064dff73a22ee2991187028a7fda90`.
- Candidate implementation/test files match the compiled isolated source byte for byte.
- Frontend: 1,052 tests passed, 11 skipped; TypeScript and ESLint passed.
- Acceptance driver tests: 47 passed, including Chinese/English controls and rejection of lost graphics contexts or replaced canvases.
- Builder/launcher regression tests: 72 passed, with 65 subtests passed.

Early test-harness failures are retained: jsdom lacked native dialog methods, and a rich Markdown demonstration report did not match the plain frozen sidecar report expected by the inspector. The harness now supplies dialog behavior and the actual fictional report text; negative controls require `DriverFault`, not any thrown error.

## Scope and evidence

Evidence is in `root-native-office-20261008-1250` under the separate `evidenceloom-validation/desktop-acceptance-package` directory: frozen source hashes, build and launch streams, proof/grant, stage observations, native shutdown, independent SQL audit and process checks.

Native UI inventory did not expose the acceptance application either before or after renderer readiness. No screenshot/manual visual review is claimed. Office appearance, active animation smoothness, user-perceived latency across workloads, Windows execution, clean installation, live-provider research quality and target-analyst acceptance remain open. Neither the build duration nor whole-fixture launch duration is a production latency benchmark.
