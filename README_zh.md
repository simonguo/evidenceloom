<p align="center">
  <img src="src-tauri/icons/128x128.png" alt="Evidence Loom 标志" width="128" height="128">
</p>

# Evidence Loom

[![CI](https://github.com/simonguo/evidenceloom/actions/workflows/ci.yml/badge.svg)](https://github.com/simonguo/evidenceloom/actions/workflows/ci.yml)
[![CodeQL](https://github.com/simonguo/evidenceloom/actions/workflows/codeql.yml/badge.svg)](https://github.com/simonguo/evidenceloom/actions/workflows/codeql.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Evidence Loom 是一个本地优先的多智能体市场研究桌面工作区。它将 Next.js 界面、Tauri 桌面外壳和嵌入式 [TradingAgents](https://github.com/TauricResearch/TradingAgents) 研究核心组合成一个可审计的工作流。

> Evidence Loom 是独立的社区项目，与 TauricResearch 不存在隶属或官方背书关系。输出来自概率模型与第三方数据，不构成金融、投资、法律或交易建议。

[产品官网](https://guoxiaoming.com/evidenceloom/) · [下载客户端](https://guoxiaoming.com/evidenceloom/#download) · [English](README.md)

## 使用工作台

[macOS beta.12](https://github.com/simonguo/evidenceloom/releases/tag/v0.1.0-beta.12) 已支持中英文工作台和股票跟踪。以下截图均使用虚构数据。

点击顶栏的 **English** 即可切换到英文，点击 **中文** 可切回。窄屏下英文按钮显示为 **EN**。应用会在本机记住选择。也可以在 **设置 → 界面设置 → 系统语言** 中选择语言并保存设置。

![中文工作台展示虚构标的星帆材料的模拟走势、投资判断、主要风险和跟踪条件](assets/desktop/workspace-zh.png)

1. **试读示例**。在空白工作台点击「打开示例报告」，或点击「新建研究 → 加载虚构示例报告」。示例无需 API Key，不会调用模型或行情服务。中英文示例可以分别保存。
2. **开始研究**。在「设置」中配置模型后，进入「新建研究」搜索公司或代码，核对标的、分析日期、研究深度和分析师团队。「输出语言」默认跟随界面语言，也可以单独填写。切换界面语言会保留手动填写的选项，运行中的任务和历史报告也会保留原文。
3. **复核结论**。在「研究过程」中点击角色查看研究内容。任务完成后，点击「查看依据」了解结论和理由。在「报告库」中可以打开历史版本、筛选待复核报告或查看评级变化。按 `⌘ K`（Mac）或 `Ctrl K`（Windows）可搜索研究记录。

### 从工作台到持续跟踪

**工作台**列出所有研究任务和运行进度。**跟踪**只收录你主动选择的股票。打开一份已保存的股票报告，点「持续跟踪」，选择「仅观察」或「已持有」，写下关注点。可以从历史版本开始，之后只比较同一任务的报告，按分析日期、版本号排序。同一代码的其他研究不会覆盖原计划。

- 在工作台的跟踪摘要里点股票代码，查看待看原因、报告日期和原文。选择「重新分析」并确认后，任务会回到工作台队列。完成后会在原任务下保存新版本，模型服务可能收费。
- 简报可以选每个工作日、每周五（默认）或仅重要变化。桌面端可以单独开启工作日行情检查，设置收盘价上穿或下穿提醒。行情变化不会改写报告评级，也不会自动调用模型。
- 在「组合风险」里按手填仓位核对行业集中度。在「决策日志」里记下判断、理由和复盘日期。标为已阅不会取消复盘，记录意向不会改动持仓或下单。可在「跟踪」中用虚构示例离线试用。

提醒仅在应用内显示。退出后检查暂停，下次打开时合并补查。检查按所选时区的工作日运行，未接入交易所节假日日历。缺少对应日期的收盘价时会提示数据缺口。详见[跟踪与复盘设计说明](docs/FOLLOW_UP.md)。

![跟踪中心展示虚构股票的持仓比例、回看安排、关注点与报告依据](website/media/tracking-zh.webp)

### 跟踪分析进度

![模拟任务进入多空研判阶段，六位成员已交付，研究经理正在工作](assets/desktop/office-progress-zh.png)

首位分析师开始工作前，底栏会显示「准备」。之后，底栏根据实际进展点亮「数据分析」「多空研判」「交易方案」「风险评估」和「组合决策」。多位分析师可以并行工作，证据不足时也可能跳过部分阶段。

右侧显示距上次更新的时间。连续 60 秒没有新消息时，提示变为琥珀色。此时可点击「查看运行详情」，检查事件记录、模型调用和工具调用。等待时间本身不能说明任务已经失败。

<details>
<summary>早期桌面版演示</summary>

https://github.com/user-attachments/assets/3cc1cd5a-ddfe-4f01-99f7-02a1f7069bd8

</details>

## 主要能力

- 协调行情、情绪、新闻、基本面、研究、交易和风险智能体。
- 桌面端通过随应用打包的 sidecar 本地运行，无需 Evidence Loom 云账户。
- 任务历史和报告保存在本机；报告版本冻结保存，支持审阅与导出。
- 报告展示输出格式验证和文本回退状态；旧报告明确标为未记录。
- 每次运行保存经过脱敏的确切研究输入、实际来源尝试、完整精度的标准化数据与引用 ID；报告版本和 HTML/Markdown/JSON 导出保留证据包及内容哈希。
- 桌面 API Key 加密保存在应用数据目录。
- 支持 OpenAI 兼容接口、Anthropic、Google、Azure OpenAI、DeepSeek、通义千问、智谱、MiniMax、OpenRouter 与本地/自定义端点。

研究准确性、证据追溯、可复现性及分析师验收仍在持续建设，见[专业化质量标准与验证证据](docs/PROFESSIONAL_QUALITY.md)。

引用 ID 只能确认来源已保存，不能证明它支持报告事实。未知发表时间及历史内容版本会明确保留，保存与截止时间限制见[证据包契约](docs/EVIDENCE_BUNDLE.md)。

## 支持平台

| 平台 | 安装包 | 源码构建 |
| --- | --- | --- |
| macOS Apple Silicon | [beta.12 DMG](https://guoxiaoming.com/evidenceloom/#download) | 支持 |
| macOS Intel | [beta.12 DMG](https://guoxiaoming.com/evidenceloom/#download) | 支持 |
| Windows x64 | 仅有 beta.6 未签名测试版 | 支持 |
| Linux | 首发不提供安装包 | 技术用户可从源码运行 |

安装包只从本仓库的 [GitHub Releases](https://github.com/simonguo/evidenceloom/releases) 下载。Windows 测试版未签名，下载前请阅读发布说明中的风险提示。

## 从源码运行

新安装建议使用 Python 3.12。项目在 Python 3.10–3.13 上进行兼容性测试，低于 3.11.5 的环境存在[依赖安全限制](docs/DEPENDENCY_SECURITY.md)。还需要[uv](https://docs.astral.sh/uv/)、Node.js 22/npm 和 Rust 1.95。

```bash
git clone https://github.com/simonguo/evidenceloom.git
cd evidenceloom
cp .env.example .env
uv sync --python 3.12 --locked --group dev
npm --prefix frontend ci
```

启动浏览器开发界面（`http://127.0.0.1:31741`）：

```bash
npm --prefix frontend run dev
```

启动 Tauri 开发应用：

```bash
npm --prefix frontend run tauri:dev
```

运行兼容上游的 CLI：

```bash
uv run tradingagents
```

选中的分析员按照 `TRADINGAGENTS_ANALYST_CONCURRENCY_LIMIT` 并发执行（默认 1）；桌面模式使用界面的并发设置。`TRADINGAGENTS_MAX_TOOL_ROUNDS` 限制每位分析员的工具轮数（默认 20），达到上限后要求其完成报告。可用 `TRADINGAGENTS_MAX_TOKENS` 和 `TRADINGAGENTS_LLM_MAX_RETRIES` 限制模型输出与 SDK 重试次数。设置 `TRADINGAGENTS_CHECKPOINT_ENABLED=true` 或传入 `--checkpoint` 可恢复兼容的 CLI 任务；运行设置改变后会重新开始。各 Provider 的思考设置和记忆结算持有期见 [.env.example](.env.example)。

`TRADINGAGENTS_HOLDING_PERIOD_DAYS` 必须是正整数（默认 5）。结算只使用完整日线收盘价，并等待退出日期在本地时间和 UTC 中都已过去，避免盘中价格永久结算记忆条目，因此可能延至次日结算。

最终结果以组合经理的明确评级为准。无法读取评级的决策显示 **暂不判断（REVIEW）**，支持单独筛选。历史工具遵守任务标的和截止日期，无法确认公开日期的财务记录不会用于历史任务。系统不会将这些缺失数据当作完整的历史财报快照。

使用 Docker 运行 CLI 环境：

```bash
docker compose run --rm evidenceloom
```

## 架构与数据流

```text
Next.js 界面
  ├─ Web 开发模式 → 本地 Next.js API → Python 研究核心
  └─ 桌面模式 → 受限 Tauri IPC → Rust 进程控制器 → Python sidecar
                                                     ├─ LLM Provider
                                                     └─ 行情/新闻数据 Provider
```

桌面设置和任务元数据保存在本地 SQLite。桌面快照接口不会返回 API Key：Rust 在本地解密后，仅将密钥注入 sidecar 进程。Web 模式的 Key 只在当前浏览器会话内存中存在，不写入 localStorage。

提示词、证券代码、日期、检索到的市场上下文及生成内容可能发送到你选择的模型和数据提供商；各 Provider 的计费、数据保留、地域处理和使用条款独立适用。使用真实持仓信息前请阅读 [PRIVACY.md](PRIVACY.md)。

## 开发检查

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

`uv run pytest` 使用虚拟凭据、临时存储并阻止网络访问，默认排除标记为 `integration` 的测试。只有在明确需要调用外部服务、且已配置对应凭据时，才使用 `uv run pytest -m integration`。

构建产物和架构相关 sidecar 均由构建流程生成，禁止提交到 Git。打包细节见 [frontend/SIDECAR.md](frontend/SIDECAR.md) 和 [frontend/DESKTOP_DISTRIBUTION.md](frontend/DESKTOP_DISTRIBUTION.md)。

## 故障排查

- **桌面应用提示缺少 sidecar：** 按 [frontend/SIDECAR.md](frontend/SIDECAR.md) 为与桌面应用相同的 Rust target 构建 runner；不要给其他架构的产物改名冒充。
- **运行环境检查失败或提示 sidecar 过旧：** 使用与应用 target 一致的 Python 解释器重新构建。检查要求实际研究依赖成功导入，仅返回启动事件 `ready` 不足以通过。打包版的冷启动导入检查设有 90 秒期限，完整分析的启动延迟仍在排查。
- **Provider 仍显示未配置：** 在设置中重新保存 API Key。也可点击「迁移旧密钥」，从旧版使用的系统凭据库转移，迁移时可能需要系统授权。
- **31741 端口被占用：** 停止冲突进程，或同时修改前端与 Tauri 开发配置中的端口。
- **干净安装失败：** 核对上文列出的 Python、Node、npm、Rust 版本，并使用带 `--locked` 的命令或 `npm ci`；不要用重建锁文件掩盖问题。
- **模型或行情请求失败：** 检查 Provider、Endpoint、账户额度、区域可用性和证券代码格式。提交 Issue 前请阅读 [SUPPORT.md](SUPPORT.md)。

## 社区与安全

- 贡献流程：[CONTRIBUTING.md](CONTRIBUTING.md) 与 [DCO.md](DCO.md)
- 安全报告：[SECURITY.md](SECURITY.md)
- 支持边界：[SUPPORT.md](SUPPORT.md)
- 隐私与威胁模型：[PRIVACY.md](PRIVACY.md)
- 上游来源：[UPSTREAM.md](UPSTREAM.md)

## 许可与上游

Evidence Loom 使用 [Apache License 2.0](LICENSE)，TradingAgents 核心以 `v0.2.5`、提交 `a5cb7cbd61d217fb0bc43f017392a861257afe6a` 为基础，并选择性同步 `v0.5.2`、提交 `8b22d43d01d9ddda5d686d093d5385884622f3de` 的修复。这不是完整的上游版本升级，内嵌包版本仍为 `0.2.5`。内部 Python 模块继续使用 `tradingagents` 以保持上游兼容，但 Evidence Loom 不会用该名称发布 PyPI 包。

归属、修改和依赖许可见 [NOTICE](NOTICE)、[MODIFICATIONS.md](MODIFICATIONS.md)、[UPSTREAM.md](UPSTREAM.md) 和 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
