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
