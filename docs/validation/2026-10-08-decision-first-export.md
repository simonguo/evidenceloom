# Decision-first report exports

HTML and Markdown exports previously placed the full metadata table and format-quality records before research, with portfolio decisions last. Both now lead with the selected report's historical judgment, research date, scope and creation timestamp, followed by its full portfolio decision and supporting research. Metadata and quality records follow the report body. Evidence, memory, readiness, numerical and source-identity appendices remain included.

This is a presentation change. Complete saved section text remains present exactly once, evidence anchors still resolve inside the HTML, and JSON serialization is unchanged. A stored rating without final prose does not become a headline recommendation; REVIEW remains “No recommendation”. Fictional-data notices and the report disclaimer remain near the top. The HTML remains self-contained and script-free, with no remote images or fonts.

## Validation

- Report export, evidence, memory, numeric review, source identity and readiness suites: **50 files, 593 tests passed**.
- Four new bilingual cases check decision-first section order, selected dates/scope, preserved risks/actions and all saved text, unchanged document/JSON state, technical-record placement and missing-final-prose behavior.
- Existing tests retain invalid-evidence precedence, quality limitations, citation anchors, safe external links, sanitization and export filenames.
- One temporary owned generator test produced Chinese and English fictional HTML/Markdown artifacts and checked their DOM section order, absence of scripts and retained quality records. The generator was removed before the production build.
- ESLint and the normal desktop frontend production build, including type checking, passed in the isolated checkout.
- Verified build proof and byte equality of all **359 frontend source/test files** with the authoritative checkout.
- Proof SHA-256: `aae0de76077a984d905751077c30f6ac5e9db03af95f6c1a2f3d9a16fc9f8dd9`.

Artifacts are under the session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-decision-first-export` directory. The four `fictional-decision-{zh,en}.{html,md}` files are previews, with hashes recorded in `proof-summary.json`.

The computer-use inventory returned no apps or browsers and reported native pipe startup failure. DOM and content checks do not establish actual layout, print pagination or screen-reader acceptance; those remain unverified. No user reports, credentials or running client processes were changed. The broad professional-product objective remains open.
