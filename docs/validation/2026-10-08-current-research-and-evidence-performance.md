# Current research and evidence validation performance

Two isolated real-provider runs used source
`a7beea9a32cc4a02cf3e69342504019cdbbf737c`, the authorized `deepseek-flash`
model, public data and research date 2026-10-08. No prior reports or user memory
were supplied. Both completed their original processes with no active callback
calls and published through `record_decision`.

| Scope | Result | Duration | Model calls | Tool callbacks | Reported tokens |
| --- | --- | ---: | ---: | ---: | ---: |
| Four analysts | REVIEW | 116.013 s | 11 | 17 | 67,008 |
| Market-only technical research | Hold | 86.956 s | 10 | 1 | 40,072 |

The full run passed current-date and fundamentals checks. Its verified market
snapshot failed; later ordinary prices/indicators did not replace that missing
verification. News and sentiment also had unresolved inputs. No synthesis model
calls followed the failed input gate.

The explicitly market-only run passed the unchanged input gate and invoked all
eight synthesis roles. Its portfolio manager returned a structured decision
including next actions, reasons, risks and review conditions. This establishes
one real permitted final-model path, not full four-analyst availability. The
saved final report contains 492 characters after removing citation markers
(including Markdown and headings). Its semantic support, especially proposed
numeric review triggers, still needs assessment. Schema validity and resolvable
citations do not establish that those triggers are justified.

Fresh-process audits validated and compared the evidence, memory decision,
report snapshot, request identity and final state logs against the persisted
copies. Readiness recomputation matched both original results. This is core
publication evidence, not desktop SQL/version acceptance or a visual review.
The browser tool still returned a request-header policy loading error.

## Measured optimization

Profiling the full-run audit recorded 425,241 calls to evidence text sanitization.
Many process ordinary alphanumeric table labels and scalar values. After URL
processing and explicit-secret removal, purely ASCII alphanumeric strings now
skip four regular-expression passes whose patterns all require separators.
No cache or credential retention is introduced. Unicode, token-shaped values,
URLs, paths and labelled secrets continue through the existing rules.

An in-process AB/BA comparison used both frozen live evidence bundles. Each
sample validated each bundle three times, checked exact result equality and
excluded the first warmup pair. Three retained samples per variant had medians
of 0.793317 s before and 0.714088 s after, approximately 10% less time for this
bounded validation workload. This does not measure page navigation, full-run
latency or packaged desktop performance. All 20,011 differential strings agreed
under three secret configurations, including malformed Unicode and redaction
boundaries. The 211 focused evidence, source, runtime, readiness, market-input
and decision tests passed, as did 58 diagnostic/credential-classification tests.
Both complete saved-run audits also passed under the optimized ledger. Ruff
and whitespace checks passed.

Local evidence directories under `evidenceloom-validation/desktop-acceptance-package`:

- `root-current-research-20261008-a7beea9`: full run, independent audit,
  profile, benchmark script and raw samples.
- `root-technical-research-20261008-a7beea9`: explicitly scoped technical run
  and independent audit.

Original live artifacts retain their original source identity. Candidate audits
are separate files identifying the optimized ledger bytes and do not rewrite
the original research or its audit. The wider product objective remains open.
