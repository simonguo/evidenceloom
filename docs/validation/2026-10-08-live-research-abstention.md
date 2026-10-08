# Real-provider research run: abstention and avoidable synthesis

Source: `a6c8250cc1c47d2e99d50038ebf6922756eb1d89`.

A four-analyst NVDA run dated 2026-10-08 used the user-authorized `deepseek-flash` model and actual public-data tools, with fresh isolated cache, evidence and memory directories. No prior reports or user research were supplied. Credentials were entered through a non-echoing prompt and were not written into the runner or this record. Tracing and diagnostic logging were disabled.

## Observed result

The graph streamed through its final decision in 272.034 seconds. It made 18 observed model calls and 23 tool calls through the callback path. Reported model usage totaled 63,731 input and 27,353 output tokens. Tool callbacks do not count every HTTP request, vendor retry or sentiment source fetch; these numbers are not a total network-request count or a currency cost.

Market and financial requests encountered unavailable/rate-limited sources. The final rating was `REVIEW`, with a 376-character Chinese explanation, including citation markers, identifying missing inputs and asking for verification before another analysis. The portfolio-manager model was not invoked. All observed model and tool calls had finished when the process exited successfully.

Offline recomputation of the saved input assessment exactly matched the graph's assessment. Its required market verification, indicator warm-up and selected-source checks did not permit a recommendation. Every citation ID in the final explanation existed in the captured evidence bundle. Citation resolution does not establish the factual support of every claim in the analyst reports.

## Workflow finding

All four analyst reports had arrived by 173.817 seconds. The system then made seven additional model calls: bull researcher, bear researcher, research manager, trader, aggressive, conservative and neutral risk analysts. These calls used 45,810 reported tokens; the interval from the last analyst report to the final result was 98.217 seconds. The deterministic input gate subsequently withheld a directional recommendation.

This is evidence for moving the input assessment before debate and trading synthesis when the collected inputs cannot permit a recommendation. It is **not** a measured speedup for an implemented early-exit path. Required follow-up:

- Keep the same input and effective-request identity checks; preserve available research and the explicit abstention result.
- Continue the normal debate and decision path when inputs permit it.
- Show roles that were not executed honestly in desktop/CLI progress and the research office.
- Verify checkpoint compatibility, saved report/memory publication and recovery for both paths.

## Scope and retained evidence

Local evidence is in `root-complete-research-20261008-1145` under the workspace's separate `evidenceloom-validation/desktop-acceptance-package` directory: runner, frozen policy, timestamped callbacks, original reports, captured evidence and readiness, result and independent `audit.json`.

The runner streamed the graph to its final decision but did not invoke `record_decision` or desktop saved-version publication. It therefore does not establish a completed published memory bundle, report-text snapshot or effective-request identity attachment. The separate [desktop integration result](2026-10-08-desktop-report-integration.md) uses fictional data and must not be relabeled as publication of this real-provider run.

This single abstention case does not establish a permitted final-model synthesis, numerical or semantic research accuracy, predictive value, production latency across workloads or professional analyst acceptance. The broader product objective remains open.
