# Requested research scope in decision generation

Technical-only research previously supplied absent fundamentals, news and sentiment reports as generic missing inputs. The trader prompt also claimed that every plan incorporated comprehensive technical, macroeconomic and sentiment research. This could make the final decision describe intentionally unrequested work as a failure, add irrelevant caveats and cite an instrument-identity receipt for that supposed gap.

All eight synthesis roles now receive the recorded requested scope. Shared report handling distinguishes unrequested work from requested reports that were not produced. Actual supplied report text is preserved even if unexpectedly outside the configured scope. Missing, empty or malformed legacy configuration remains unknown; coverage is never inferred from available reports. The trader's unconditional comprehensive-analysis claim is removed. Scope metadata is explicitly not source evidence or proof of successful research. No extra model calls are added, and the input gate and historical reports are unchanged.

## Verification

- 107 focused tests passed: scope behavior across all eight synthesis roles, missing and malformed configuration, source context, structured agents, decision reliability, early gating and decision briefs.
- 68 additional graph-runtime and structured-output tests passed.
- Ruff over the agents and new tests passed; `git diff --check` passed.

An isolated current-date NVDA technical research run completed in 88.734 seconds with four model calls and eight tool callbacks. The verified market snapshot and some subsequent retrievals failed. The unchanged input gate returned `REVIEW` and made zero synthesis calls. Publication completed in 7.042 seconds. A separate process reloaded the artifacts and passed evidence, report snapshot, request identity, memory, log equality and readiness recomputation checks. This run verifies the failed-input path, not the changed synthesis behavior.

A separate final-model replay used the frozen inputs from the earlier successful market-only run (`b515ccb5-741e-437b-8b82-a774b3ffde03`), including its conflicting upstream prose. It completed in 13.362 seconds with one structured `Hold` response. The report described technical-only coverage rather than missing unrequested reports, and attached no identity citation to that limitation. All emitted citation IDs resolved. Original inputs remained unchanged; no new market retrieval, publication or memory write occurred in the replay. As before, identity came from its saved receipt and absent operational counters were initialized, so this is not an exact historical prompt A/B.

Local receipts and candidate source hashes are under `evidenceloom-validation/desktop-acceptance-package/root-scoped-research-20261008-3e83b57` and `root-scope-final-replay-20261008-3e83b57`. Their recorded Git revision is the parent of this uncommitted-at-execution candidate; the accompanying source hashes identify the tested agents. Credentials are absent from saved artifacts.

## Remaining work

The replay still conflated the two displayed indicator dates with the available qualified history and repeated parts of its trend/momentum rationale. Resolving citations does not prove their semantic support. The live run also demonstrates continuing provider availability limits. These observations do not establish full four-analyst success, general decision reliability, UI acceptance or professional product completion.
