# Decision reading after an incomplete run

The decision page now distinguishes waiting, starting, running, stopping, stopped, failed, result-unconfirmed and stop-unconfirmed states. A completed run without final prose says that no final conclusion was saved. Queueing no longer displays an active-analysis spinner. Result and stop confirmation states name the existing recovery controls at the top of the page.

When the current run has no confirmed complete conclusion, a compact card identifies the most recent saved version by version number, its own research date, ticker and historical judgment. The card does not render historical report prose or pass it off as the current run's conclusion. Missing saved final prose suppresses the saved rating. If the newest saved version is partial, it remains the offered version rather than silently substituting an older complete report.

“Read this report” explicitly selects the card's version before opening history and focuses the history region. Ordinary history-tab navigation still preserves a prior manual selection. No new analysis, export or model request is made by opening the saved report.

## Validation

- Task-detail, decision-reading and report-export suites: **29 files, 245 tests passed**.
- New coverage checks ten incomplete states in both languages, spinner behavior, retained-output suppression, absence of an empty history card, saved-context accuracy, REVIEW wording, rating-only snapshots and explicit version navigation after a different historical selection.
- Existing completed-report reading, trading-plan deferral, history selection/export, deletion and chart-navigation tests remain passing.
- ESLint and the normal desktop frontend production build, including type checking, passed in the isolated validation checkout.
- Verified the generated build proof and byte equality of all **353 frontend source/test files** with the authoritative checkout.
- Proof SHA-256: `0cac537dd52b491fff4b5c95fc08a330512182bdc146186b5e7505bde376d290`.

Logs and proof summary are in the session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-decision-recovery` directory. The computer-use inventory again returned no apps or browsers and reported native pipe startup failure, so actual desktop layout, screen-reader behavior and click latency remain unverified. User data, settings and running client processes were preserved. This change does not complete the overall professional-product acceptance objective.
