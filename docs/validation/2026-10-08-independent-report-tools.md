# Load saved-report tools independently

Opening report comparison previously loaded one module containing comparison, numeric review, evidence/readiness/identity inspectors and memory evaluation tools. Each view now has its own dynamic entry point. Reading still does not request these tools. Loaded views reopen synchronously; a failed view retains its retry action without affecting another view.

The selected-view component owns its pending result and failure state. Switching views cannot publish a late response into the new view. Report changes while loading use the current selected version when the tool becomes available. Technical review retains the same frozen-review callback binding and evaluation workflow; numeric review retains its version-specific component identity.

## Generated bundle observation

Compared normal production output from baseline `477e826` with this candidate, using the dynamic imports in the generated report chunk. Numbers are uncompressed file bytes requested by those entry points, excluding already shared application chunks, network compression, caching and execution time.

| Entry | Dynamic chunk IDs | Bytes |
| --- | --- | ---: |
| Baseline: any saved-report tool | 787, 855 | 81,542 |
| Candidate: report comparison | 692 | 18,869 |
| Candidate: numeric review | 106 | 25,858 |
| Candidate: technical details | 787, 546 | 38,423 |

Comparison's additional script bytes are about 77% lower. This is not a measured interaction-latency or whole-app performance result. Visiting all tools still loads their corresponding code.

## Validation

- Report export/history, numeric review and memory suites: **34 files, 368 tests passed**.
- Added a controlled loading case through the real report panel: reading requests no tools, comparison does not request numeric/technical tools, late comparison completion cannot overwrite numeric loading, a report change during loading is respected, cached tools reopen immediately, and technical failure leaves comparison usable.
- First report-only run: 137 passed and one failed because a technical-details test assumed that comparison had already loaded every tool. The test now waits for the actual requested section. Final related suites passed without changing the expected technical content.
- ESLint and the normal desktop frontend production build, including type checking, passed in the isolated validation checkout.
- Build proof verified against the exported output; all **350 frontend source/test files** matched the authoritative checkout. The removed combined module was also absent from the validation checkout.
- Proof SHA-256: `e0106f533c556f63ffecf72a57bc92316029e2c5a2c18fc6862a249fa1ed1d64`.

Session artifacts: `evidenceloom-recovery-validation-3hv5q3hn/artifacts-independent-report-tools`, including retained baseline chunks, bundle observations, test logs and proof summary.

Computer-use inventory returned no apps or browsers and native pipe startup failure. Actual browser/WebView click latency was not measured. User storage, credentials and the running client were not changed. The broader professional-product and desktop acceptance objectives remain open.
