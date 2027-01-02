<p align="center">
  <img src="src-tauri/icons/128x128.png" alt="Evidence Loom logo" width="128" height="128">
</p>

# Evidence Loom

[![CI](https://github.com/simonguo/evidenceloom/actions/workflows/ci.yml/badge.svg)](https://github.com/simonguo/evidenceloom/actions/workflows/ci.yml)
[![CodeQL](https://github.com/simonguo/evidenceloom/actions/workflows/codeql.yml/badge.svg)](https://github.com/simonguo/evidenceloom/actions/workflows/codeql.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Evidence Loom is a local-first desktop workspace for multi-agent market research. It packages a Next.js interface, a Tauri desktop shell, and an embedded [TradingAgents](https://github.com/TauricResearch/TradingAgents) research core into one auditable workflow.

> Evidence Loom is an independent community project and is not affiliated with or endorsed by TauricResearch. Outputs are generated from probabilistic models and third-party data. They are not financial, investment, legal, or trading advice.

[Website](https://guoxiaoming.com/evidenceloom/) · [Download the desktop app](https://guoxiaoming.com/evidenceloom/#download) · [中文说明](README_zh.md)

## Explore the workspace

[macOS beta.12](https://github.com/simonguo/evidenceloom/releases/tag/v0.1.0-beta.12) includes the bilingual workspace and stock tracking. The screenshots use fictional data.

Choose **English** in the top bar to switch from Chinese, or **中文** to switch back. On a small screen the English button reads **EN**. The app remembers your choice on this device. You can also choose **Settings → Interface → System Language** and select **Save Settings**.

![English workspace with an illustrative chart, investment thesis, risks and monitoring conditions for the fictional EVDM.TEST](assets/desktop/workspace-en.png)

1. **Try a sample.** Choose **Open sample report** on an empty workspace, or **New research → Load Fictional Demo Report** at any time. The example runs offline without an API key. You can keep the English and Chinese samples side by side.
2. **Start research.** Configure a model in **Settings**, then search for a company or ticker in **New research**. Check the instrument, research date, depth and analyst team. **Output Language** follows the interface until you edit the field. Switching the interface leaves running tasks and saved reports in their original language.
3. **Review the evidence.** Open a role in the **Research** tab to inspect its work. After completion, select **Read the reasoning** for the conclusion and supporting evidence. Use **Reports** to revisit a saved version, filter for **Needs review** or find **Rating changes**. Press `⌘ K` on Mac or `Ctrl K` on Windows to search research history.

### From the workspace to the watchlist

The **Workspace** lists all research tasks and queue activity. **Tracking** shows stocks you choose to follow. Open a saved stock report, select **Track stock**, choose **Watching** or **Holding** and note what you want to check. You can start with a historical version. Each plan follows one task, ordered by research date and then version number. Separate tasks for the same ticker do not replace it.

- Select a ticker in the workspace summary to see pending changes and open the dated reports. Confirm **Run research** to queue the original task again. Completion saves a new version and provider charges may apply.
- Choose weekday, Friday (default) or changes-only briefs. On desktop, opt into weekday price checks and an optional crossing alert. A price update leaves the report rating intact and never starts a model run.
- Use **Exposure** for sector totals based on manual weights. Use **Journal** to record a decision, its rationale and a review date. Reading a brief leaves scheduled reviews open. Journal entries never change holdings or place orders. A fictional example works offline.

Reminders appear in the app. Checks pause on exit and resume at the latest checkpoint on launch. They use weekdays in the selected time zone without an exchange holiday calendar. The app flags missing closing prices. See the [design notes and fictional prototype](docs/FOLLOW_UP.md) in Chinese.

![Tracking a fictional stock with a manual position weight, review date, research notes and report history](website/media/tracking-en.webp)

### Follow a live run

![Simulated research run with the Research Manager working during the debate stage and six roles finished](assets/desktop/office-progress-en.png)

The bottom bar shows **Setup** until the first analyst starts. It then follows confirmed role activity through **Analysis**, **Debate**, **Trading**, **Risk** and **Decision**. Analysts can work in parallel, and a run can skip stages when evidence is insufficient. The timer shows how long it has been since the last update and turns amber after 60 seconds. Open **Run details** to inspect events and model or tool calls. The timer alone cannot tell you whether the run has failed.

<details>
<summary>Earlier desktop walkthrough</summary>

https://github.com/user-attachments/assets/3cc1cd5a-ddfe-4f01-99f7-02a1f7069bd8

</details>

## What it does

- Coordinates market, sentiment, news, fundamentals, research, trading, and risk agents.
- Runs locally through a packaged sidecar on desktop; no Evidence Loom cloud account is required.
- Keeps task history and reports on the device, with frozen report versions for review and export.
- Shows output-format validation and text fallback in reports; legacy reports retain an explicit unknown status.
- Saves the exact sanitized research inputs, actual provider attempts, full-precision normalized data, and citation IDs with each run; report versions and HTML/Markdown/JSON exports retain the evidence bundle and content hashes.
- Encrypts desktop API keys in the application data directory.
- Supports OpenAI-compatible APIs, Anthropic, Google, Azure OpenAI, DeepSeek, Qwen, GLM, MiniMax, OpenRouter, and local/custom endpoints.

Research quality, evidence provenance, reproducibility, and analyst acceptance remain active development work. See the [professional quality criteria and evidence](docs/PROFESSIONAL_QUALITY.md).

Saved citation IDs identify captured sources; they do not prove factual support. Unknown publication dates and historical content vintages remain explicit. See the [evidence bundle contract](docs/EVIDENCE_BUNDLE.md) for retention and cutoff limits.

## Supported platforms

| Platform | Installer | Source build |
| --- | --- | --- |
| macOS Apple Silicon | [beta.12 DMG](https://guoxiaoming.com/evidenceloom/#download) | Supported |
| macOS Intel | [beta.12 DMG](https://guoxiaoming.com/evidenceloom/#download) | Supported |
| Windows x64 | Unsigned beta.6 test build only | Supported |
| Linux | Not published for the first release | Supported for technical users |

Only download installers from this repository's [GitHub Releases](https://github.com/simonguo/evidenceloom/releases). The Windows beta.6 test installer is unsigned. Review the release warning before downloading.

## Run from source

Use Python 3.12 for new installations. Python 3.10–3.13 are tested for compatibility. [Legacy dependency limitations](docs/DEPENDENCY_SECURITY.md) apply before Python 3.11.5. You also need [uv](https://docs.astral.sh/uv/), Node.js 22 with npm, and Rust 1.95.

```bash
git clone https://github.com/simonguo/evidenceloom.git
cd evidenceloom
cp .env.example .env
uv sync --python 3.12 --locked --group dev
npm --prefix frontend ci
```

Start the browser development UI at `http://127.0.0.1:31741`:

```bash
npm --prefix frontend run dev
```

The browser development server and `npm --prefix frontend run start` bind to `127.0.0.1` by default. Use Next.js's `--hostname` option after npm's `--` separator to choose another listening address explicitly. Tauri continues to use the local development server on port 31741.

Start the Tauri development app:

```bash
npm --prefix frontend run tauri:dev
```

Run the upstream-compatible CLI:

```bash
uv run tradingagents
```

Selected analysts run concurrently up to `TRADINGAGENTS_ANALYST_CONCURRENCY_LIMIT` (default 1); the desktop uses its concurrency setting. `TRADINGAGENTS_MAX_TOOL_ROUNDS` bounds each analyst's tool rounds (default 20), after which it is asked to finish its report. Optional `TRADINGAGENTS_MAX_TOKENS` and `TRADINGAGENTS_LLM_MAX_RETRIES` bound model output and SDK retries. Set `TRADINGAGENTS_CHECKPOINT_ENABLED=true` or pass `--checkpoint` to resume compatible CLI runs; changed run settings start a fresh checkpoint. See [.env.example](.env.example) for provider-specific thinking controls and the holding period used to settle memory entries.

Research agents produce concise briefs: an assessment, decisive cited facts, material limitations and what would change the assessment. Debate roles focus on the strongest disagreement and can concede unsupported positions. These are writing targets, not hard truncation or factual guarantees; source records and readiness checks are preserved. The market analyst starts with the verified snapshot and requests additional series only for a material gap, avoiding duplicate indicator retrieval. Research-only roles do not issue final trading ratings.

The Research Manager receives the original analyst briefs alongside the debate, so a debater's interpretation is not its only input. Its hand-off focuses on the decisive reason, counterargument and conditional next steps, without assuming a standard allocation. The Trader is instructed to omit sizing when caller portfolio and risk constraints are absent. These instructions do not independently validate claims or make the intermediate plan an executable order.

`TRADINGAGENTS_HOLDING_PERIOD_DAYS` must be a positive integer (default 5). Settlement uses completed daily closes and waits until the exit date has passed in both local time and UTC, so a live candle cannot permanently settle a memory entry. This can delay settlement until the following day.

The Portfolio Manager's explicit rating is authoritative. A decision with no readable rating retains **REVIEW** and displays **No recommendation** (暂不判断); it can be filtered separately. Historical tools enforce the run's instrument and cutoff date; financial records without a known publication date are withheld for historical runs. Missing historical data remains a limitation rather than a reconstructed filing vintage.

Run the Docker CLI environment:

```bash
docker compose run --rm evidenceloom
```

## Architecture and data flow

```text
Next.js UI
  ├─ web development mode → local Next.js API routes → Python research core
  └─ desktop mode → restricted Tauri IPC → Rust process controller → packaged Python sidecar
                                                        ├─ LLM provider APIs
                                                        └─ market/news data providers
```

Desktop settings and task metadata use a local SQLite database. Secret values are never returned by desktop snapshot APIs: Rust decrypts them from the application data directory and injects them only into the sidecar process. Web-mode keys stay in memory for the current browser session and are not written to localStorage.

Prompts, tickers, dates, retrieved market context, and generated content may be sent to the model and data providers you configure. Provider billing, retention, geographic processing, and acceptable-use terms apply independently. Review [PRIVACY.md](PRIVACY.md) before using real portfolio information.

## Development checks

```bash
uv lock --check
uv run ruff check .
uv run ruff format --check .
uv run pytest

npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend audit --audit-level=high

cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --locked -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked
```

`uv run pytest` uses dummy credentials, temporary storage, and blocked network access. Tests marked `integration` are excluded by default. Run them explicitly with `uv run pytest -m integration` only when external provider calls are intended and the required credentials are configured.

The scheduled and pull-request security checks also audit the exported, hash-pinned Python runtime dependencies. Frontend production auditing remains separate from the full development-tool audit. See the [dependency security record](docs/DEPENDENCY_SECURITY.md) for commands and the remaining unpatched development dependency.

Build outputs and architecture-specific sidecars are generated locally and must not be committed. See [frontend/SIDECAR.md](frontend/SIDECAR.md) and [frontend/DESKTOP_DISTRIBUTION.md](frontend/DESKTOP_DISTRIBUTION.md) for packaging details.

## Troubleshooting

- **The desktop app reports a missing sidecar:** build the runner for the same Rust target as the app by following [frontend/SIDECAR.md](frontend/SIDECAR.md); never rename a runner built for another architecture.
- **The runtime check fails or reports an outdated sidecar:** rebuild with a Python interpreter matching the app's target. The check requires actual research imports; a bootstrap `ready` response alone is insufficient. Packaged cold-import checks have a 90-second deadline, and full analysis startup latency remains under investigation.
- **A provider is still shown as unconfigured:** save its API key again in Settings. To transfer a key saved by a previous version, use **Move previous API key** in Settings. The operating system may request authorization for that transfer.
- **Port 31741 is already in use:** stop the conflicting process or set a different development port consistently in the frontend and Tauri development configuration.
- **A clean install fails:** confirm the supported Python, Node, npm, and Rust versions above, then run the commands with `--locked`/`npm ci`; do not regenerate lockfiles as a workaround.
- **Model or market-data requests fail:** verify the selected provider, endpoint, account quota, regional availability, and symbol format. See [SUPPORT.md](SUPPORT.md) before opening an issue.

## Community and security

- Contributions: [CONTRIBUTING.md](CONTRIBUTING.md) and [DCO.md](DCO.md)
- Security reports: [SECURITY.md](SECURITY.md)
- Support boundaries: [SUPPORT.md](SUPPORT.md)
- Privacy and threat model: [PRIVACY.md](PRIVACY.md)
- Upstream provenance: [UPSTREAM.md](UPSTREAM.md)

## License and upstream

Evidence Loom is licensed under [Apache License 2.0](LICENSE). Its modified TradingAgents core starts from `v0.2.5` at commit `a5cb7cbd61d217fb0bc43f017392a861257afe6a`, with selected fixes adapted from `v0.5.2` at commit `8b22d43d01d9ddda5d686d093d5385884622f3de`. This is a selective synchronization; the embedded package version remains `0.2.5`. The internal Python module remains named `tradingagents` for upstream compatibility; Evidence Loom does not publish that name to PyPI.

See [NOTICE](NOTICE), [MODIFICATIONS.md](MODIFICATIONS.md), [UPSTREAM.md](UPSTREAM.md), and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for attribution, modifications, and dependency licensing.
