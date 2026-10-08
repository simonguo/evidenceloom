# Price-chart navigation without repeated loading

Base: `3e39348`. The commit containing this record identifies the candidate.

The task page previously cleared chart data and scheduled a new request 500 ms after every visit to the Candles tab. Returning from the decision or report history repeated that work. The page now starts its first request on demand, without the timer, and keeps one request/result for the current task-page scope. A new symbol, analysis date, settings object or task identity creates a separate resource; a late response from the previous scope cannot replace current prices. Leaving the page releases subscriptions, and no global or persisted chart cache is introduced.

The chart has an explicit refresh/retry action. Refresh keeps the existing chart visible, prevents duplicate requests and identifies retained prices if refresh fails. Empty results remain a completed empty state. The chart panel and request lifecycle are extracted from the task page into the existing charts directory.

## Evidence

- Eleven task-page/hook regressions cover immediate request dispatch, completed and pending request reuse, completion while another tab is open, refresh failure/retry, initial failure/retry, empty data, scope changes and late responses, cached-price removal, and Strict Mode replay. They use mocked price requests and a lightweight chart-rendering stub; they validate application behavior, not provider latency or actual canvas rendering.
- With the original task page restored in the isolated validation checkout, the two immediate-request/navigation cases fail: the request count remains zero without advancing the old timer. Candidate tests pass without advancing it. This establishes removal of the explicit delay, not a measured 500 ms improvement in total page rendering.
- The isolated frontend suite passed 1,035 tests with 11 skipped. The current office-model test was then synchronized separately and passed all three cases; its previous version was present at full-suite collection. TypeScript, ESLint and the normal desktop frontend build passed.
- The normal frontend proof was independently verified. Proof SHA-256: `eedd7b5d758a6214dc1162a2cbc3d55108c59bae133369d3d179a94ed85fec9e`. All five changed implementation/test files matched the isolated build inputs byte for byte.

Evidence files are retained in `root-chart-navigation-20261008-1230` under the separate `evidenceloom-validation/desktop-acceptance-package` directory. Chrome tab creation failed with `Unable to load browser request-header policy`; no screenshot, real-browser latency, native IPC, provider freshness or end-to-end chart-rendering result is claimed. The user's existing server and research data were left in place.
