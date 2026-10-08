# SH/SZ daily adapter interpretation and usable indicators

The preceding live Tencent snapshot for `600519.SS`, analysis date `2026-10-08`, returned 640 valid rows but no usable indicators: date-only rows had unknown completion and the adapter discarded known adjustment metadata. This change preserves price basis and explicitly versions the application's interpretation of those date labels. It does not describe an inferred timezone as provider-returned metadata.

## Change

The two narrowly scoped declarations apply only to the exact Tencent SH/SZ daily endpoint/response key and the Eastmoney daily endpoint with echoed code/market. Original date labels must be canonical `YYYY-MM-DD`. Malformed dates or truncated Tencent rows fail the response; invalid price/volume cells remain visible to the integrity assessment rather than silently disappearing. Tencent `qfqday`/`day` and Eastmoney `fqt=1` supply recorded adjustment basis. Display CSV retains its six ordinary date/OHLCV columns; saved evidence retains the added provenance.

The [contract](../RESEARCH_READINESS.md) records the declaration per row and uses market-quality schema v2, `adapter_contract` origin and `elapsed_adapter_daily_rows` status. Python, browser and native readers independently check the binding before accepting elapsed rows. V1 quality, including original unknown or symbol-convention clocks, retains its old meaning. No old artifact is rewritten. Raw source timestamps remain naive; the application does not invent an offset returned by either provider.

The declared interpretation is an application assumption about these fields, not a claim of authoritative Tencent/Eastmoney timezone documentation. Exchange-local dates and observation UTC dates must both have elapsed. Calendar coverage and revision vintage remain unknown. Same-day bars may be excluded while earlier eligible rows support indicators; failed/partial receipts, stale history, invalid OHLCV and missing identity are still evaluated independently.

## Actual production-adapter observation

An owned, model-free production verifier call repeated `600519.SS` / `2026-10-08` with no adapter mocks. It completed in **2.317 seconds**, receiving **640 rows from Tencent**, latest label **2026-09-30**. All **640 rows were eligible** and all **11 default indicators were available**. The saved quality records forward-adjusted basis and the adapter-origin Shanghai date interpretation. The resulting receipt passed Python offline validation.

The final gate remained **review_required**, with **recommendation_allowed=false**, because the latest usable date exceeded the existing three-calendar-day age policy. No holiday exemption was invented to obtain a recommendation. This probe used no model/API key, did not run an end-to-end research graph and did not write user settings or the user's task database. It does not establish investment quality or forecast accuracy.

## Validation

- Python: **232 passed** across adapter, saved-input, verifier, readiness, evidence-source and upstream reliability suites; **46 passed** in additional desktop evidence, persistence, graph and saved-market-context suites. No full Python rerun was claimed for this change.
- Frontend: **1,183 passed, 13 skipped** across the full suite; ESLint passed. Skipped native/conditional cases are not desktop UI evidence.
- Rust: **321 passed, 4 ignored** in the full default suite. A subsequent test-only addition exercised actual in-memory SQLite store/load/deduplication for both new Python-produced receipts; the final **19 readiness tests passed**. The broader full run precedes that additional test assertion, with production Rust code unchanged.
- A shared fictional fixture uses `000000.SZ`, synthetic prices and dates including weekends. Python, TypeScript and Rust replay the same opaque evidence/assessment payloads; it does not certify a trading calendar. Tests reject mismatched providers, endpoints, instrument forms, declaration IDs, timezone origins, offsets, intraday labels, price bases and v1 reinterpretation.
- The first scoped Python run exposed an isolated-import regression plus two test expectations inconsistent with existing gate policy. The pure saved-row verifier remains independently importable using only the standard library. Corrected tests retain fallback review and provisional-row exclusion behavior; no gate restriction was removed to make tests pass.
- The first Rust invocation incorrectly requested a library target; this package has a binary test target. The corrected invocations above completed successfully.
- Scoped Ruff checks and formatting, Cargo formatting and strict all-target Clippy passed.
- Normal desktop frontend build and final proof: **passed**, proof SHA-256 `8007eb110a1ec50294fcea364d9b60b099aa95ba11be23ef6ce4cdab058ff52c`. An earlier successful build's proof correctly failed after the SQLite test addition changed a bound Rust input. That earlier proof is not credited as final validation.

These are local source, build, offline replay and production-data observations. No new WebView, Tauri IPC, GPU, packaged/signed release, independent analyst or expert research acceptance was completed in this change. The broad product goal remains incomplete.

## Owned artifacts

Artifacts are under `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-daily-contract/`. `artifact-hashes.json` records the logs, actual snapshot, assessment and evidence envelope. `source-hashes.json` binds the changed source/test bytes. The isolated frontend/native source comparison covered 421 files with no differences from the working tree.

| Artifact | SHA-256 |
| --- | --- |
| Live result | `1a23f15019f3887e27488a6bea5347fc0866d4f9ce9869af67627af5daabb97b` |
| Scoped Python result | `3a9dafb18205a3e41dea8a3f48c24b96c65e7070b01869fc037759f88655aaea` |
| Full frontend result | `7105fde610dfae75267888c4c2383b17f17ceb663739821742058d869e081128` |
| Final native readiness + SQLite result | `561786adce5b650708d6385dbfbb9981b5eb322b13d9ae90ab89ade4cbb213be` |
