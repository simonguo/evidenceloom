# Live synthetic decision-brief observation

At source `635b7f2dd56ecfb9f43bc85275c019287ef4c78f`, the production Portfolio Manager node was called through the user-authorized OpenAI-compatible gateway with requested model alias `deepseek-flash`. This was a bounded format/expression probe using invented inputs, not real market research. The full graph and its deterministic input gate were **not** executed. Gateway routing and underlying model identity were not independently verified.

## Input and observed result

The fictional case supplied revenue growth of 8%, operating margin declining from 18% to 16%, unaccepted planned capacity, a flat price trend, and unknown holdings/cash/risk tolerance. It supplied no absolute profit, supported price target, entry threshold or position size. Research and trader plans asked the manager to balance those observations and await margin stabilization/customer acceptance. No user research records were sent.

- Configured limits: 1,400 output tokens per generation, zero SDK retries, 30-second request timeout.
- Observed HTTP requests: **one POST, HTTP 200**; no fallback generation was observed.
- Observed node duration: **8.8 seconds**. This excludes application startup, upstream analyst work, evidence collection, storage and rendering.
- Returned canonical rating: **Hold**.
- Recorded quality: `validated_schema`, schema `PortfolioDecision`, source `structured`.
- Rendered output: 327 characters total; 237 CJK characters including headings. These counts are not a general brevity or semantic-quality pass rate.

Inspection of this one response found a decision summary, two reasons, two risks, a next step and two review conditions. It preserved the distinction between margin compression and unknown absolute-profit direction, did not treat planned capacity as realized profit, and added no price target or position size. Its holder/prospective-investor distinction was conditional. Some margin/acceptance language repeated across sections; no prompt was tuned on this single observation.

These observations do not certify factual support, recommendation quality, predictive value, refusal behavior on this live gateway, or general consistency across repeated/model/language cases. Schema validation is separate from financial confidence.

## Related deterministic checks

The structured-output, decision-reliability, portfolio-brief and withheld-review suites passed **113 tests**. Inspected coverage includes reuse of usable prose without an extra paid generation, exhausted retry budgets, truncated/filtered output, empty/refused responses, empty typed summaries, conflicting ratings and concise deterministic REVIEW messages. Those are controlled tests, not additional live provider observations.

## Artifact and credential handling

The session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-live-decision-brief` directory contains the probe, synthetic output, request-count summary, test log and hashes. The credential was supplied through a non-echoing terminal prompt and kept in the child process environment; it was not written into the probe or application settings. External tracing and logging were disabled. Exceptions were recorded by class/status only. The saved artifacts were checked for the supplied credential format without printing any secret.

- `result.json`: `d8862c106d513101431d344c08b26c63aa249da26fcde3bbbda314c419842c5a`
- `synthetic-brief.md`: `77d70ad7c17aca181a78e1e41959f388d1f11f9b10cdf70dabada1f4cf2b5dc9`

No production source or user data changed in this pass. Real desktop interaction/visual acceptance, complete research execution and independently adjudicated analyst/expert evaluation remain open.
