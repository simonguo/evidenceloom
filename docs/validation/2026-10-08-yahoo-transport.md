# Yahoo transport dependency upgrade

The preceding live market-flow attempt at `49a721b` returned no usable prices. Follow-up diagnostics at `e69f40e` found that the installed and locked yfinance 1.5.1 could abort at its preliminary Cookie request, before reaching the chart endpoint. The production `load_ohlcv("SPY", "2026-10-08", fill_gaps=False)` raised `VendorUnavailableError` with a timeout cause. A separate bounded HTTP trace recorded a timeout and TLS connection error at `fc.yahoo.com`.

## Change and provenance

The project now requires yfinance **>=1.7.0** and locks **1.7.0**. The [official release](https://github.com/ranaroussi/yfinance/releases/tag/1.7.0) includes proxy fixes. Its [tagged HTTP implementation](https://raw.githubusercontent.com/ranaroussi/yfinance/1.7.0/yfinance/data.py) allows a Cookie/crumb transient failure to defer to the actual endpoint, which can serve chart requests without that preliminary token. A target endpoint failure still fails the request. No certificate-validation override, proxy change or market-data fabrication was added.

`uv lock --upgrade-package yfinance==1.7.0` changed only yfinance's resolved version. Its new lxml dependency edge refers to the already-resolved package; other package versions did not change. `uv lock --check --offline` passes. The new wheel was downloaded from the URL supplied by the PyPI release metadata and checked against its SHA-256 before extraction:

- Wheel: `yfinance-1.7.0-py3-none-any.whl`
- SHA-256: `91281ecd1f71069a37155ff8653aff2d3085f3492bd8721f18b70955da62911a`
- Candidate lock SHA-256: `c8e0a5d87439ba2a83fb0a0f6824852a77d81348023992c771f1c2858ce579c7`

Package download also encountered TLS/timeout failures; an IPv4 download from the same official URL succeeded and passed the same hash check. This is not proof of a general IPv6 diagnosis. Validation uses the extracted wheel as an owned Python-path overlay over the existing Python 3.10 environment. All twelve applicable requirements in its wheel metadata are satisfied by installed packages. This is not a fresh environment or packaged desktop validation. The active user's virtual environment was not replaced during the running desktop session; activating the dependency change requires syncing the lock and restarting the relevant process.

## Regression validation

Three new offline transport cases exercise the actual installed yfinance HTTP machinery through Evidence Loom's `yf_retry` wrapper. They cover Cookie timeout, Cookie connection failure and a chart TLS failure. With 1.5.1, the two Cookie cases fail before the chart can answer; the chart-failure preservation control passes. With 1.7.0, all three pass. The tests never disable TLS verification and never open real network connections. They prove a bounded request path, not real financial accuracy.

The first candidate test fixture lacked the consent response's standard `content` field; its three failures were fixture errors. After correcting that fixture, the three cases passed. The final baseline comparison uses the corrected fixture and retains its two expected product failures separately.

The final Python 3.10 overlay run passed **2,097 tests**, with **one integration case deselected** and **eight retained model-list compatibility warnings**, in 841.38 seconds. The new transport cases passed again in the final full run. Scoped Ruff checks, formatting and whitespace checks pass. Frontend/Rust source did not change and their suites/builds were not rerun for this dependency change. Native packaging and a clean installation remain separate checks.

| Verification artifact | SHA-256 |
| --- | --- |
| Old-version transport comparison | `124da2540e9c35dbd2c19be3ed28639763ce467b2bb4efe474017b3a8ffd6c63` |
| Final three-case transport run | `5ad44fcbab5b1a62accd98f30f480e7444c2d93918dcb92607c3c9cccc47f5eb` |
| Full Python test log | `341be5c4ea89768eb12c3df9b1b7b169b317a49d9d164e585c13ed18a1bdc776` |

## Live limitations and next investigation

A first 1.7.0 diagnostic reached the chart endpoint and later profile endpoints, but hit its eight-request diagnostic budget. It did not obtain a price series. A separate production `load_ohlcv` probe used a fresh owned cache, a 16-request budget, eight-second per-request timeouts and a 120-second deadline: Cookie and crumb requests returned responses, but the chart request failed with a TLS error. A separate IPv4-only owned diagnostic reached that same chart request and timed out. Neither attempt acquired usable prices, and IPv4-only behavior was **not** added to production. Their elapsed times are not a performance comparison because limits, cache states and live network responses differ.

A separate model-free default A-share verification request for `600519.SS` did receive 640 Tencent rows, with latest provider date 2026-09-30. The snapshot marked their integrity valid but completion and price basis unknown, leaving zero rows eligible for indicator calculations. Transport availability therefore does not establish a supported recommendation. Preserving provider adjustment/time semantics through this adapter remains an explicit next investigation; no timezone or completion metadata was invented to make the gate pass.

The owned `artifacts-market-connectivity` directory contains package provenance, baseline/candidate transport traces, production probe results, original A-share evidence, lock output and test logs. Cache paths are owned; no application task/settings database or model credential was used. The original model-flow attempt and every unsuccessful diagnostic remain recorded. Complete live research, actual desktop rendering/packaging and independent analyst/expert acceptance remain open.
