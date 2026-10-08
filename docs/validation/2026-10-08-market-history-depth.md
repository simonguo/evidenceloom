# Market history depth in model inputs

Real final-decision replays repeatedly described the previous/latest indicator columns as only two qualified source observations. The saved NVDA market input actually contained 1,254 eligible provider rows. That misreading generated a false data-insufficiency risk in the concise report.

New snapshots now state received rows, rows within the requested date window, and rows eligible for indicator calculations after integrity and completion checks. The previous/latest columns are explicitly a comparison view drawn from that history. History depth remains separate from each indicator's warm-up requirement and from exchange-calendar completeness. Invalid or unknown-completion inputs cannot gain eligibility from their row count. Both the market analyst and final decision instructions reinforce this distinction.

This changes model input presentation, not indicator arithmetic, integrity/completion policy, recommendation gates or saved historical reports. It adds no requests.

## Verification

- 82 focused tests passed across market validation, saved market context, readiness and early gating. New cases cover sufficient history, genuinely short history, same-day exclusion, unknown timezone, invalid observations, future rows and identical duplicates.
- Ruff and `git diff --check` passed.
- The original saved provider rows were rendered offline with their original observation time. The resulting full quality assessment, including every indicator value, exactly matched the saved assessment. The new text correctly reported 1,254 received, in-window and calculation-eligible rows. Original artifacts remained unchanged; no provider access or publication occurred.
- A real final-model replay with the original snapshot text and additional instructions still repeated the two-observation error (9.653 seconds, one structured `Hold` call). This negative result is retained.
- A separate controlled diagnostic substituted the candidate-rendered snapshot in the final prompt while retaining the original upstream prose. It completed in 15.978 seconds with one structured `Hold` call and omitted the false two-observation limitation. This used identical underlying saved rows and calculations; it did not rewrite the original evidence envelope, publish a report, or write memory.

Local source hashes, runners, original/candidate outputs, manual review and receipts are under `evidenceloom-validation/desktop-acceptance-package/root-history-depth-replay-20261008-d784007`. Credentials are absent from saved artifacts. The source revision in the runners is the parent commit; accompanying file hashes identify the candidate tested before commit.

## Limits

The controlled diagnostic is one stochastic final-model observation, not a full new graph run or semantic acceptance. The output still used an overly strong absence-of-bearish-evidence phrase, and its review conditions remain model inferences rather than validated predictive thresholds. Historical reports retain their original wording. General factual reliability, broader analyst workflows and product acceptance remain open.
