# Lighter report-history reading

Baseline: `40a3ac1`. Report reading previously imported the export document
builder, including its export-only dependency path, and eagerly assembled all
report groups even while they were folded. The reader now imports a pure content
module. Each group captures the selected version's strings and assembles its
Markdown only when opened. Export materializes every group as before.

## Verification

- 136 focused report/export/page tests passed. The new reading test proves that
  opening the full-analysis container does not assemble its still-folded groups,
  opening one group reads only that group, and a version change discards the
  previous expanded state and text. Type checking and lint passed after renaming
  a test variable rejected by Next's `no-assign-module-variable` lint rule.
- A differential comparison with the baseline Git blob preserves all expanded
  preview and export section strings across forty fictional versions in both
  languages. Each report contains approximately 372,141 characters.
- Two normal desktop frontend builds completed in the isolated validation
  checkout. Both retained build proofs were independently verified. The first
  verification attempt used an incompatible Python version; the next correctly
  rejected the baseline after candidate sources had replaced its live inputs.
  Restoring the recorded baseline source/output bytes in that owned checkout
  allowed verification; candidate files/output were then restored and verified
  again. The authoritative development server and its build output were untouched.

## Bounded measurements

The history panel's emitted JavaScript chunk decreased from 29,022 to 20,006
uncompressed bytes, a reduction of 9,016 bytes (31%). In both builds, the task
page's history loader imports that single chunk. This is the panel chunk's
size, not total application bytes or a measured interaction speedup.

An alternating before/after Node benchmark prepared the preview and read its
conclusion 2,000 times per sample. After one warmup pair, four samples per
variant had medians of 54.102 ms before and 2.254 ms after. The absolute saving
per preparation is small; this benchmark excludes React, Markdown parsing,
layout and browser navigation and does not prove that visible report switching
is now smooth. Actual browser/WebView latency and visual acceptance remain open.

Local scripts, samples, normal-build logs and proof references are retained in
`evidenceloom-validation/desktop-acceptance-package/root-report-reading-40a3ac1`.

## Follow-up: defer the current decision's folded trading plan

At `4b446e9`, the current decision page still rendered the entire trading-plan
Markdown inside a closed native disclosure. The plan now mounts only when opened
and unmounts when folded. Changing plan text or task ID resets it to folded;
unrelated updates preserve an open plan. The conclusion continues to render first.

English and Chinese regressions wrap the real Markdown renderer with input
instrumentation and use a fictional plan containing sixty tables. They require
no plan input or table DOM while folded, the original complete plan on opening,
and no remaining plan body after folding. Additional cases cover changed content,
task changes, unrelated statistics updates, and incomplete runs. The old decision
component fails both initial folded-input checks. An initial candidate test run
also exposed duplicate toggle deliveries causing redundant component renders;
equal-state toggle updates now bail out.

All 75 relevant decision/task-page tests, ESLint and the normal desktop frontend
build passed, including type checking. The build proof verifies against current
inputs/output, with all 340 frontend source files matching the authoritative
checkout. Proof SHA-256:
`db824ab43ca16dcb5ae517bcae7dff9637422949a19fe6475eda5af9cd0de9e6`.

Browser/app inventory returned empty with a native-pipe startup error. No browser
latency, native WebView timing or visual acceptance is claimed. This eliminates
specific unused rendering work; expanding the plan still incurs its rendering
cost. Logs and proof details are in the owned local directory
`/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-lazy-trading-plan`.
User data, settings, credentials and running application processes were untouched.
