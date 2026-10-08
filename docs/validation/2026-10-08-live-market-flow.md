# Live market-data failure and a concise recovery brief

One isolated run at source `49a721b` used the production `TradingAgentsGraph.propagate` entry point for SPY, research date 2026-10-08, ETF asset type and the market analyst only. It requested the user-authorized gateway's `deepseek-flash` alias in Chinese. This was an actual provider/model attempt with no invented price inputs. It did **not** obtain a usable price series or complete a supported investment recommendation. The attempt remains in the evidence as source-unavailable, not as a successful research-quality evaluation.

## Observed execution

- Configured limits: 1,800 output tokens per generation, zero SDK retries, four analyst tool rounds, one investment/risk debate round, 18 model requests maximum, 40-second request timeout and a 420-second owned-process deadline.
- The harness subclass changed only transport timeout/client instrumentation. Production tools, graph routing, input assessment and persistence ran unchanged. Model routing behind the gateway was not independently verified.
- Three model POSTs returned HTTP 200. The measured harness duration was **12.137 seconds**, including imports and graph setup after credential entry; it is not a desktop interaction or general performance benchmark.
- Instrument identity was recorded as available. The verified market snapshot, direct price-history request and 50-day moving-average request each recorded an unavailable yfinance attempt. No price observations were obtained. The receipts do not establish a more specific cause of the provider failure.
- The deterministic input gate withheld the recommendation (`REVIEW`, `recommendation_allowed=false`). Investment and risk debate histories were empty; the gated final decision required no additional model generation. This does not exercise those later model nodes with live market evidence.
- The original report, four evidence records, research-memory bundle, report-text snapshot and effective-request identity were saved in owned storage. Output-format quality was empty; no schema-validation claim is made for the analyst's prose.

## Product change based on the observation

The original final brief repeated provider failure under both market verification and market sources, then asked the reader to "resolve the gaps". A wholly unavailable market source now has one explanation and a practical next step:

> 行情数据未能获取，暂时无法形成有依据的判断。
>
> 稍后重新分析。若仍无法获取行情，请检查数据源设置与连接。

The compact path requires the three specific unavailable market checks and their matching failure reasons. Additional unresolved historical, conflicting-data, selected-source or instrument-identity problems retain the detailed explanation. It changes presentation for newly generated decisions, not input-gate policy, canonical rating, existing saved reports or underlying receipts.

Offline replay of the **same actual saved assessment** produced a 131-character brief versus 258 previously, counting headings, rating and citation markup. `validate_readiness` accepted the new text with `REVIEW`. The assessment and original saved snapshot stayed byte/content unchanged. This replay made no model request and is distinct from a second live run.

## Verification and artifacts

An initial six-suite run passed **172 tests** across brief rendering, readiness, structured output, decision reliability, portfolio briefs and graph runtime. After formatting and adding two persisted-evidence cases, the final focused brief/readiness run passed **52 tests**. The added cases cover Chinese/English source outages, retention of receipts, and preservation of historical, conflict, news and identity explanations. Scoped Ruff checks, format checks and diff whitespace checks pass. No frontend or Rust source changed; their build/runtime checks were not rerun for this Python presentation change.

The owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-live-market-flow` directory holds the harness, safe configuration, original/revised prose, execution summary, original saved artifacts, replay checks and test logs. Results, evidence, memory and Yahoo cache paths were isolated from the user's application storage. The credential was supplied through a non-echoing terminal prompt, used only in child-process memory/environment and omitted from the harness/settings/artifacts. External tracing and logging were disabled; caught exceptions record class/status only. Probe outputs and saved result JSON were scanned for the supplied credential format without printing it.

| Artifact | SHA-256 |
| --- | --- |
| `result.json` | `d19306677b94bf81d1cd74aaaca3d641d28cee710f42ad68308a06806fc6a8b2` |
| Original saved state | `0c742741e32927172d3975d7145911e263b3e38f3e26133b0029214d63470418` |
| `revised-decision.md` | `ec97f8cd4af8c839576f34f27f90e7ffbc8d78089f49c50ce854ae382b0fad20` |
| `final-tests.log` | `e302056e103b9cf19af8ad7e64bb5854ac03faefe0b9274aa4c33b0a7856a191` |

A current computer-use inventory again returned no apps/browsers and a native-pipe startup failure. Actual desktop rendering, complete live-data research, independent analyst/expert assessment and the broader product objective remain open. This one abstention observation establishes none of predictive quality, competitive ranking or general model reliability.
