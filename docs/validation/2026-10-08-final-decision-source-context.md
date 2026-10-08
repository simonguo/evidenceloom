# Final decision source context

The final portfolio manager now receives the original saved market snapshots alongside upstream summaries, in its existing model call. This supports the decision-first report: shortening an answer must not preserve an incorrect summary of its inputs.

The change was prompted by the isolated market-only NVDA run recorded in `2026-10-08-current-research-and-evidence-performance.md`. Its tool snapshot explicitly recorded the adjusted price basis, while analyst prose called the basis unknown. An analyst-proposed RSI 60 threshold also propagated into the final review conditions without a supplied tested basis.

The helper validates the evidence bundle and instrument/date before use, includes all available matching market snapshot receipts with their original citations, and treats them as data. It does not select a convenient observation. If their combined text exceeds 24,000 characters, it explicitly omits the context rather than silently truncating it. Missing legacy bundles remain compatible. The prompt distinguishes dated measurements from validated decision thresholds and places the snapshots after the agent debate for final cross-checking. Input gates and existing saved reports are unchanged.

## Checks

- 110 focused Python cases passed, covering source integrity, instrument/date isolation, multiple snapshots, context limits, single-call structured output, decision briefs, reliability and early gating.
- Ruff and `git diff --check` passed.
- Two isolated real-provider final-model replays used the same saved upstream input, `deepseek-flash`, zero SDK retries and a 45-second request timeout. Each completed with one model call and structured `Hold`; durations were 6.016 and 31.171 seconds. The first replay preceded the stronger threshold guidance and still repeated RSI 60. The final candidate omitted that threshold and fixed future moving-average prices from its review conditions. Neither output repeated the unknown-price-basis claim.
- Original source bytes remained unchanged. No new provider data, full graph execution, report publication or memory write occurred. Missing operational counters were initialized and identity context came from its original captured receipt; these were not exact historical prompt A/B replays.

Local receipts are under `evidenceloom-validation/desktop-acceptance-package/root-final-source-context-20261008-d9f36f7`: runner, initial/final outputs and results, source hashes and manual review. Credentials are absent from these artifacts.

## Remaining limitations

This is additional model context, not deterministic semantic verification. The final replay still attached an instrument-identity citation to a claim about missing research, and described two displayed observations in a way that can be confused with total source-history coverage. It also exceeded the requested Chinese brevity target. Citation IDs resolve, but that does not establish support for their attached claims. Further semantic and readability work remains necessary; the replay does not demonstrate general factual reliability, investment validity or professional acceptance.
