#!/usr/bin/env python3
# ruff: noqa: E402 - bootstrap commands deliberately precede research imports
from __future__ import annotations

import json
import sys
import time
from datetime import datetime
from typing import Any, Dict, Iterable, List
from urllib.parse import urlsplit, urlunsplit

# Command-line diagnostics must not initialize the research runtime. Keep normal
# module imports intact for callers that use or patch the analysis helpers.
_BOOTSTRAP_PAYLOAD = None
if __name__ == "__main__":
    from cli.runner_diagnostics import bootstrap

    _bootstrap_status, _BOOTSTRAP_PAYLOAD = bootstrap()
    if _bootstrap_status is not None:
        raise SystemExit(_bootstrap_status)

try:
    from cli.analysis_progress import (
        ANALYST_ORDER,
        MessageBuffer,
        classify_message_type,
        update_analyst_statuses,
    )
    from cli.stats_handler import StatsCallbackHandler
    from cli.symbols import detect_asset_type, normalize_ticker_symbol
    from tradingagents.default_config import DEFAULT_CONFIG, validate_holding_period_days
    from tradingagents.agents.utils.output_quality import (
        merge_output_quality,
        sanitize_output_quality,
    )
    from tradingagents.evidence import (
        audit_citations,
        merge_evidence_bundles,
        sanitize_diagnostic,
        validate_evidence_bundle,
    )
    from tradingagents.graph.analyst_execution import (
        AnalystWallTimeTracker,
        build_analyst_execution_plan,
    )
    from tradingagents.graph.trading_graph import TradingAgentsGraph
    from tradingagents.agents.utils.rating import run_rating
    from tradingagents.memory.schema import validate_bundle as validate_memory_bundle
    from tradingagents.research.numeric_review import (
        NumericReviewError,
        public_report_copy,
        validate_report_text_snapshot,
    )
    from tradingagents.research.effective_request_identity import (
        POLICY_SHA256 as EFFECTIVE_REQUEST_POLICY_SHA256,
        EffectiveRequestIdentityError,
        validate_effective_request_identity,
    )
    from tradingagents.llm_clients.factory import build_llm_kwargs
    from tradingagents.llm_clients.base_client import normalize_utf8_text
    from cli.research_manifest import research_manifest
    from cli.runner_protocol import emit
    from cli.runner_diagnostics import (
        memory_inventory_requested,
        read_memory_inventory,
        read_request,
        verify_runtime_requested,
    )
except Exception as _runtime_import_error:  # noqa: BLE001 - import failures are protocol events
    if (
        _BOOTSTRAP_PAYLOAD is None
        or _BOOTSTRAP_PAYLOAD.get("__command") != "smoke_test"
        or _BOOTSTRAP_PAYLOAD.get("verifyRuntime") is not True
    ):
        raise
    from cli.runner_diagnostics import emit_error

    emit_error(_runtime_import_error, "Research runtime could not be initialized")
    raise SystemExit(1) from None

REPORT_SECTION_KEYS = [
    "market_report",
    "sentiment_report",
    "news_report",
    "fundamentals_report",
    "investment_plan",
    "trader_investment_plan",
    "final_trade_decision",
]


def normalize_analysts(raw: Iterable[str], asset_type: str) -> List[str]:
    selected = {str(item).lower() for item in raw}
    analysts = [analyst for analyst in ANALYST_ORDER if analyst in selected]
    if asset_type == "crypto":
        analysts = [analyst for analyst in analysts if analyst != "fundamentals"]
    if not analysts:
        raise ValueError("at least one valid analyst must be selected")
    return analysts


def build_config(payload: Dict[str, Any]) -> Dict[str, Any]:
    config = DEFAULT_CONFIG.copy()
    research_depth = int(payload.get("researchDepth") or 1)
    config["max_debate_rounds"] = _positive_int(payload.get("maxDebateRounds"), research_depth)
    config["max_risk_discuss_rounds"] = _positive_int(payload.get("maxRiskRounds"), research_depth)
    config["analyst_concurrency_limit"] = _positive_int(
        payload.get("analystConcurrencyLimit"), config.get("analyst_concurrency_limit", 1)
    )
    config["news_article_limit"] = _positive_int(
        payload.get("newsArticleLimit"), config.get("news_article_limit", 20)
    )
    config["global_news_article_limit"] = _positive_int(
        payload.get("globalNewsArticleLimit"), config.get("global_news_article_limit", 10)
    )
    config["global_news_lookback_days"] = _positive_int(
        payload.get("globalNewsLookbackDays"), config.get("global_news_lookback_days", 7)
    )
    config["checkpoint_enabled"] = bool(payload.get("checkpointEnabled", False))
    for payload_key, config_key in (
        ("maxTokens", "max_tokens"),
        ("llmMaxRetries", "llm_max_retries"),
        ("maxToolRounds", "max_tool_rounds"),
    ):
        if payload.get(payload_key) is not None:
            config[config_key] = payload[payload_key]
    config["holding_period_days"] = validate_holding_period_days(
        payload.get("holdingPeriodDays", config.get("holding_period_days", 5))
    )

    provider = payload.get("llmProvider")
    if isinstance(provider, str) and provider.strip():
        config["llm_provider"] = provider.strip().lower()

    optional_mapping = {
        "backendUrl": "backend_url",
        "quickThinkLlm": "quick_think_llm",
        "deepThinkLlm": "deep_think_llm",
        "outputLanguage": "output_language",
        "openaiReasoningEffort": "openai_reasoning_effort",
        "googleThinkingLevel": "google_thinking_level",
        "anthropicEffort": "anthropic_effort",
        "benchmarkTicker": "benchmark_ticker",
    }
    for payload_key, config_key in optional_mapping.items():
        value = payload.get(payload_key)
        if isinstance(value, str) and value.strip():
            config[config_key] = value.strip()

    temperature = _optional_float(payload.get("temperature"))
    if temperature is not None:
        config["temperature"] = temperature

    config["data_vendors"] = {
        **config.get("data_vendors", {}),
        "core_stock_apis": str(
            payload.get("coreStockApis") or config["data_vendors"]["core_stock_apis"]
        ).strip(),
        "technical_indicators": str(
            payload.get("technicalIndicators") or config["data_vendors"]["technical_indicators"]
        ).strip(),
        "fundamental_data": str(
            payload.get("fundamentalData") or config["data_vendors"]["fundamental_data"]
        ).strip(),
        "news_data": str(payload.get("newsData") or config["data_vendors"]["news_data"]).strip(),
    }

    build_llm_kwargs(config)
    return config


def describe_llm_config(config: Dict[str, Any]) -> str:
    provider = str(config.get("llm_provider") or "openai").strip().lower()
    quick_model = str(config.get("quick_think_llm") or "").strip() or "--"
    deep_model = str(config.get("deep_think_llm") or "").strip() or "--"
    endpoint = safe_public_endpoint(config.get("backend_url")) or "provider default"
    return (
        f"LLM configuration: provider={provider}; endpoint={endpoint}; "
        f"quick={quick_model}; deep={deep_model}"
    )


def safe_public_endpoint(value: Any) -> str:
    raw = str(value or "").strip()
    if not raw:
        return ""
    try:
        parsed = urlsplit(raw)
        hostname = parsed.hostname
        port = parsed.port
    except ValueError:
        return "[invalid URL]"
    if not parsed.scheme or not hostname:
        return "[invalid URL]"
    host = f"[{hostname}]" if ":" in hostname else hostname
    if port:
        host = f"{host}:{port}"
    return urlunsplit((parsed.scheme, host, parsed.path, "", ""))


def _positive_int(value: Any, fallback: int) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return int(fallback)
    return parsed if parsed > 0 else int(fallback)


def _optional_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def current_stats(stats_handler: StatsCallbackHandler, started_at: float) -> Dict[str, Any]:
    stats = stats_handler.get_stats()
    return {
        "llmCalls": stats["llm_calls"],
        "toolCalls": stats["tool_calls"],
        "tokensIn": stats["tokens_in"],
        "tokensOut": stats["tokens_out"],
        "elapsedSeconds": round(time.time() - started_at, 1),
    }


def status_snapshot(buffer: MessageBuffer) -> Dict[str, str]:
    return dict(buffer.agent_status)


def report_snapshot(buffer: MessageBuffer) -> Dict[str, Any]:
    return dict(buffer.report_sections)


def current_agent(buffer: MessageBuffer) -> str:
    for agent, status in buffer.agent_status.items():
        if status == "in_progress":
            return agent
    return buffer.current_agent or ""


def infer_chunk_agent(buffer: MessageBuffer, chunk: Dict[str, Any]) -> str:
    report_agents = {
        "market_report": "Market Analyst",
        "sentiment_report": "Sentiment Analyst",
        "news_report": "News Analyst",
        "fundamentals_report": "Fundamentals Analyst",
        "trader_investment_plan": "Trader",
    }
    for key, agent in report_agents.items():
        if chunk.get(key):
            return agent

    debate_state = chunk.get("investment_debate_state") or {}
    if debate_state.get("judge_decision"):
        return "Research Manager"
    current_response = str(debate_state.get("current_response") or "")
    if current_response.startswith("Bull Analyst:"):
        return "Bull Researcher"
    if current_response.startswith("Bear Analyst:"):
        return "Bear Researcher"

    risk_state = chunk.get("risk_debate_state") or {}
    if risk_state.get("judge_decision"):
        return "Portfolio Manager"
    risk_speakers = {
        "Aggressive": "Aggressive Analyst",
        "Conservative": "Conservative Analyst",
        "Neutral": "Neutral Analyst",
    }
    if risk_state.get("latest_speaker") in risk_speakers:
        return risk_speakers[risk_state["latest_speaker"]]
    risk_current = [
        ("current_aggressive_response", "Aggressive Analyst"),
        ("current_conservative_response", "Conservative Analyst"),
        ("current_neutral_response", "Neutral Analyst"),
    ]
    for key, agent in risk_current:
        if str(risk_state.get(key) or "").strip():
            return agent

    return current_agent(buffer)


def emit_progress(
    buffer: MessageBuffer,
    stats_handler: StatsCallbackHandler,
    started_at: float,
    message: str | None = None,
    output_quality: Dict[str, Any] | None = None,
    evidence_bundle: Dict[str, Any] | None = None,
) -> None:
    event = {
        "type": "progress",
        "agentStatuses": status_snapshot(buffer),
        "reportSections": report_snapshot(buffer),
        "stats": current_stats(stats_handler, started_at),
    }
    if message:
        event["message"] = message
        event["messageType"] = "System"
        agent = current_agent(buffer)
        if agent:
            event["agent"] = agent
    if output_quality is not None:
        event["outputQuality"] = sanitize_output_quality(output_quality)
    if evidence_bundle:
        event["evidenceBundle"] = validate_evidence_bundle(evidence_bundle)
    emit(event)


def resolve_pending_entries_safely(
    graph: TradingAgentsGraph,
    ticker: str,
    buffer: MessageBuffer,
    stats_handler: StatsCallbackHandler,
    started_at: float,
) -> None:
    try:
        graph._resolve_pending_entries(ticker)
    except Exception as exc:  # noqa: BLE001 - historical refresh must not block a new run
        emit(
            {
                "type": "message",
                "messageType": "System",
                "message": f"Skipped historical outcome refresh ({type(exc).__name__})",
                "agentStatuses": status_snapshot(buffer),
                "reportSections": report_snapshot(buffer),
                "stats": current_stats(stats_handler, started_at),
            }
        )


def update_reports_from_chunk(buffer: MessageBuffer, chunk: Dict[str, Any]) -> None:
    if chunk.get("investment_debate_state"):
        debate_state = chunk["investment_debate_state"]
        bull_hist = debate_state.get("bull_history", "").strip()
        bear_hist = debate_state.get("bear_history", "").strip()
        judge = debate_state.get("judge_decision", "").strip()

        if bull_hist or bear_hist:
            for agent in ["Bull Researcher", "Bear Researcher", "Research Manager"]:
                buffer.update_agent_status(agent, "in_progress")
        if bull_hist:
            buffer.update_report_section(
                "investment_plan", f"### Bull Researcher Analysis\n{bull_hist}"
            )
        if bear_hist:
            buffer.update_report_section(
                "investment_plan", f"### Bear Researcher Analysis\n{bear_hist}"
            )
        if judge:
            buffer.update_report_section(
                "investment_plan", f"### Research Manager Decision\n{judge}"
            )
            for agent in ["Bull Researcher", "Bear Researcher", "Research Manager"]:
                buffer.update_agent_status(agent, "completed")
            buffer.update_agent_status("Trader", "in_progress")

    if chunk.get("trader_investment_plan"):
        buffer.update_report_section("trader_investment_plan", chunk["trader_investment_plan"])
        buffer.update_agent_status("Trader", "completed")
        buffer.update_agent_status("Aggressive Analyst", "in_progress")

    if chunk.get("risk_debate_state"):
        risk_state = chunk["risk_debate_state"]
        risk_updates = [
            ("aggressive_history", "Aggressive Analyst", "### Aggressive Analyst Analysis"),
            ("conservative_history", "Conservative Analyst", "### Conservative Analyst Analysis"),
            ("neutral_history", "Neutral Analyst", "### Neutral Analyst Analysis"),
        ]
        for state_key, agent, heading in risk_updates:
            history = risk_state.get(state_key, "").strip()
            if history:
                if buffer.agent_status.get(agent) != "completed":
                    buffer.update_agent_status(agent, "in_progress")
                buffer.update_report_section("final_trade_decision", f"{heading}\n{history}")

        judge = risk_state.get("judge_decision", "").strip()
        if judge:
            buffer.update_agent_status("Portfolio Manager", "in_progress")
            buffer.update_report_section(
                "final_trade_decision", f"### Portfolio Manager Decision\n{judge}"
            )
            for agent in [
                "Aggressive Analyst",
                "Conservative Analyst",
                "Neutral Analyst",
                "Portfolio Manager",
            ]:
                buffer.update_agent_status(agent, "completed")


def compact_final_state(final_state: Dict[str, Any]) -> Dict[str, Any]:
    from tradingagents.memory.publication import validate_completed_memory

    memory = validate_completed_memory(
        final_state.get("memory_bundle"), final_state.get("evidence_bundle"), owner=final_state
    )
    manifest = final_state.get("evidence_bundle", {}).get("manifest", {})
    marker = manifest.get("effective_request_identity_policy_sha256")
    if "effective_request_identity_policy_sha256" in manifest and (
        marker != EFFECTIVE_REQUEST_POLICY_SHA256 or "effective_request_identity" not in final_state
    ):
        raise EffectiveRequestIdentityError()
    snapshot = None
    if final_state.get("report_text_snapshot"):
        snapshot = validate_report_text_snapshot(
            final_state["report_text_snapshot"], final_state["evidence_bundle"]
        )
        if snapshot["report_sections"] != {
            key: final_state.get(key) for key in REPORT_SECTION_KEYS
        }:
            raise NumericReviewError()
        if memory is not None:
            from tradingagents.memory.schema import utc_timestamp

            if utc_timestamp(snapshot["captured_at"]) < utc_timestamp(
                memory["decision_snapshot"]["decision"]["recorded_at"]
            ):
                raise NumericReviewError()
    assessment = None
    if "effective_request_identity" in final_state:
        assessment = validate_effective_request_identity(
            final_state["effective_request_identity"],
            final_state["evidence_bundle"],
            final_state.get("report_text_snapshot"),
        )
        if (
            marker is not None
            and assessment["summary"]["unsafe_record_ids"]
            and run_rating(final_state) != "REVIEW"
        ):
            raise EffectiveRequestIdentityError()
    keys = [*REPORT_SECTION_KEYS, "final_rating", "run_settings"]
    compact = {key: final_state.get(key) for key in keys if key in final_state}
    if "output_quality" in final_state:
        compact["output_quality"] = sanitize_output_quality(final_state["output_quality"])
    if final_state.get("evidence_bundle"):
        compact["evidence_bundle"] = validate_evidence_bundle(final_state["evidence_bundle"])
    if memory is not None:
        compact["memory_bundle"] = memory
    if final_state.get("research_readiness"):
        compact["research_readiness"] = final_state["research_readiness"]
    if snapshot is not None:
        compact["report_text_snapshot"] = snapshot
    if assessment is not None:
        compact["effective_request_identity"] = assessment
    return compact


def run_post_completion_tasks(
    graph: TradingAgentsGraph,
    config: Dict[str, Any],
    ticker: str,
    analysis_date: str,
    final_state: Dict[str, Any],
    buffer: MessageBuffer,
    stats_handler: StatsCallbackHandler,
    started_at: float,
) -> None:
    warnings: List[str] = []

    def record_warning(label: str, exc: Exception) -> None:
        warning = f"{label} ({type(exc).__name__})"
        warnings.append(warning)
        print(f"TradingAgents post-run warning: {warning}", file=sys.stderr, flush=True)

    try:
        graph._log_state(analysis_date, final_state)
    except Exception as exc:  # noqa: BLE001 - result persistence must not change run outcome
        record_warning("failed to write state log", exc)

    if config.get("checkpoint_enabled"):
        try:
            graph.clear_checkpoint_on_success(
                ticker, analysis_date, str(final_state.get("asset_type") or "stock")
            )
        except Exception as exc:  # noqa: BLE001 - checkpoint cleanup should not mark analysis failed
            record_warning("failed to clear checkpoint", exc)

    if warnings:
        emit(
            {
                "type": "message",
                "messageType": "System",
                "message": "Analysis completed, but some post-run cleanup was skipped: "
                + "; ".join(warnings),
                "agentStatuses": status_snapshot(buffer),
                "reportSections": report_snapshot(buffer),
                "stats": current_stats(stats_handler, started_at),
            }
        )


def run(payload: Dict[str, Any]) -> None:
    ticker = normalize_ticker_symbol(str(payload.get("ticker") or "SPY"))
    asset_type = str(payload.get("assetType") or detect_asset_type(ticker).value)
    analysis_date = str(payload.get("analysisDate") or datetime.now().strftime("%Y-%m-%d"))
    selected_analysts = normalize_analysts(payload.get("analysts") or ANALYST_ORDER, asset_type)
    config = build_config(payload)

    stats_handler = StatsCallbackHandler()
    analyst_execution_plan = build_analyst_execution_plan(
        selected_analysts,
        concurrency_limit=config["analyst_concurrency_limit"],
    )
    analyst_wall_time_tracker = AnalystWallTimeTracker(analyst_execution_plan)

    graph = TradingAgentsGraph(
        selected_analysts,
        config=config,
        debug=False,
        callbacks=[stats_handler],
    )
    secrets = graph._evidence_secrets()
    emit(
        {
            "type": "message",
            "messageType": "runtime",
            "message": sanitize_diagnostic(describe_llm_config(config), secrets=secrets),
        }
    )

    buffer = MessageBuffer()
    buffer.init_for_analysis(selected_analysts)
    started_at = time.time()

    emit(
        {
            "type": "started",
            "message": sanitize_diagnostic(
                f"Started analysis for {ticker} on {analysis_date}", secrets=secrets
            ),
            "messageType": "System",
            "agentStatuses": status_snapshot(buffer),
            "reportSections": report_snapshot(buffer),
            "stats": current_stats(stats_handler, started_at),
        }
    )

    try:
        tid = graph.begin_checkpoint(ticker, analysis_date, asset_type)
        init_agent_state = graph.create_run_state(ticker, analysis_date, asset_type)
        args = graph.propagator.get_graph_args(callbacks=[stats_handler])
        if tid is not None:
            args.setdefault("config", {}).setdefault("configurable", {})["thread_id"] = tid
            emit_progress(
                buffer,
                stats_handler,
                started_at,
                "Resuming saved analysis" if graph._resuming else "Starting fresh analysis",
            )

        final_state: Dict[str, Any] = {
            key: init_agent_state[key]
            for key in ("run_settings", "evidence_bundle")
            if key in init_agent_state
        }
        previous_state: Dict[str, Any] = {}
        processed_message_ids = set()

        for messages, state, agent in graph.stream_run(
            graph.checkpoint_input(init_agent_state), include_agent=True, **args
        ):
            chunk = state or {}
            if agent is None:
                changes = {
                    key: value for key, value in chunk.items() if previous_state.get(key) != value
                }
                previous_state.update(chunk)
            else:
                changes = chunk
            chunk_agent = agent or infer_chunk_agent(buffer, changes)
            for message in messages:
                message_id = getattr(message, "id", None)
                if message_id is not None:
                    if message_id in processed_message_ids:
                        continue
                    processed_message_ids.add(message_id)

                message_type, content = classify_message_type(message)
                if content and content.strip():
                    emit(
                        {
                            "type": "message",
                            "messageType": message_type,
                            "message": sanitize_diagnostic(content.strip(), secrets=secrets),
                            "agent": chunk_agent,
                        }
                    )

                if hasattr(message, "tool_calls") and message.tool_calls:
                    for tool_call in message.tool_calls:
                        if isinstance(tool_call, dict):
                            tool_name = tool_call.get("name", "tool")
                        else:
                            tool_name = getattr(tool_call, "name", "tool")
                        emit(
                            {
                                "type": "message",
                                "messageType": "Tool",
                                "message": sanitize_diagnostic(
                                    f"{tool_name} called", secrets=secrets
                                ),
                                "agent": chunk_agent,
                            }
                        )

            published_changes = public_report_copy(changes, secrets=secrets)
            update_analyst_statuses(
                buffer, published_changes, wall_time_tracker=analyst_wall_time_tracker
            )
            update_reports_from_chunk(buffer, published_changes)
            quality = merge_output_quality(
                final_state.get("output_quality"), chunk.get("output_quality")
            )
            evidence = merge_evidence_bundles(
                final_state.get("evidence_bundle"), chunk.get("evidence_bundle")
            )
            if evidence:
                evidence = audit_citations(evidence, report_snapshot(buffer))
            emit_progress(
                buffer, stats_handler, started_at, output_quality=quality, evidence_bundle=evidence
            )
            final_state.update(
                {key: value for key, value in chunk.items() if key != "analyst_started"}
            )
            final_state["output_quality"] = quality
            if evidence:
                final_state["evidence_bundle"] = evidence

        decision = run_rating(final_state)
        for agent in list(buffer.agent_status.keys()):
            buffer.update_agent_status(agent, "completed")
        published_final = public_report_copy(final_state, secrets=secrets)
        for section in list(buffer.report_sections.keys()):
            if section in published_final:
                buffer.update_report_section(section, published_final[section])
        if final_state.get("evidence_bundle"):
            ledger = getattr(graph, "_evidence_ledger", None)
            if ledger is not None:
                final_state["evidence_bundle"] = ledger.bundle(reports=report_snapshot(buffer))
            else:
                final_state["evidence_bundle"] = audit_citations(
                    final_state["evidence_bundle"], report_snapshot(buffer)
                )
            # Persist the frozen decision/contract before publishing completion.
            # Optional state-log/checkpoint cleanup remains in post-completion work.
            graph.record_decision(ticker, analysis_date, final_state, persist_state=False)
            for section in list(buffer.report_sections.keys()):
                if section in final_state:
                    buffer.update_report_section(section, final_state[section])

        emit(
            {
                "type": "completed",
                "message": analyst_wall_time_tracker.format_summary(),
                "messageType": "System",
                "agentStatuses": status_snapshot(buffer),
                "reportSections": (
                    final_state["report_text_snapshot"]["report_sections"]
                    if final_state.get("report_text_snapshot")
                    else report_snapshot(buffer)
                ),
                "stats": current_stats(stats_handler, started_at),
                "decision": decision,
                "runSettings": final_state.get("run_settings", graph.run_settings()),
                "outputQuality": sanitize_output_quality(final_state.get("output_quality")),
                **(
                    {"evidenceBundle": validate_evidence_bundle(final_state["evidence_bundle"])}
                    if final_state.get("evidence_bundle")
                    else {}
                ),
                **(
                    {"memoryBundle": validate_memory_bundle(final_state["memory_bundle"])}
                    if final_state.get("memory_bundle")
                    else {}
                ),
                **(
                    {"researchReadiness": final_state["research_readiness"]}
                    if final_state.get("research_readiness")
                    else {}
                ),
                **(
                    {
                        "reportTextSnapshot": validate_report_text_snapshot(
                            final_state["report_text_snapshot"], final_state["evidence_bundle"]
                        )
                    }
                    if final_state.get("report_text_snapshot")
                    else {}
                ),
                **(
                    {
                        "effectiveRequestIdentity": validate_effective_request_identity(
                            final_state["effective_request_identity"],
                            final_state["evidence_bundle"],
                            final_state["report_text_snapshot"],
                        )
                    }
                    if "effective_request_identity" in final_state
                    else {}
                ),
                "finalState": compact_final_state(final_state),
            }
        )
        run_post_completion_tasks(
            graph, config, ticker, analysis_date, final_state, buffer, stats_handler, started_at
        )
    finally:
        graph.end_checkpoint()


def main() -> int:
    try:
        payload = _BOOTSTRAP_PAYLOAD if _BOOTSTRAP_PAYLOAD is not None else read_request()
        if payload.get("__command") == "smoke_test":
            if memory_inventory_requested(payload):
                emit(read_memory_inventory(payload))
                return 0
            # All normal research imports succeeded; no clients or sources ran.
            emit({"type": "runtime_ready" if verify_runtime_requested(payload) else "ready"})
            return 0
        if payload.get("__command") == "evidence_manifest":
            from pathlib import Path
            import tradingagents

            package = Path(tradingagents.__file__).parent
            emit(research_manifest(package))
            return 0
        if payload.get("__command") == "resolve_instrument":
            from resolve_instrument import resolve

            emit(resolve(payload))
            return 0
        if payload.get("__command") == "load_ohlcv_chart":
            from load_ohlcv_chart import load_chart

            symbol = str(payload.get("symbol") or "")
            curr_date = str(payload.get("currDate") or payload.get("curr_date") or "")
            print(
                normalize_utf8_text(
                    json.dumps(load_chart(symbol, curr_date), ensure_ascii=False, allow_nan=False)
                ),
                flush=True,
            )
            return 0
        if payload.get("__command") == "test_llm":
            from test_llm import test_connection

            print(
                normalize_utf8_text(
                    json.dumps(test_connection(payload), ensure_ascii=False, allow_nan=False)
                ),
                flush=True,
            )
            return 0
        if payload.get("__command") is not None:
            raise ValueError("Unknown runner command")
        run(payload)
        return 0
    except Exception as exc:  # noqa: BLE001 - bridge must surface any backend failure to UI
        secrets = tuple(
            value
            for key, value in DEFAULT_CONFIG.items()
            if isinstance(value, str)
            and value
            and any(marker in key.lower() for marker in ("api_key", "token", "secret", "password"))
        )
        error = sanitize_diagnostic(str(exc), secrets=secrets)
        print(
            f"Evidence Loom runner error ({type(exc).__name__}): {error}",
            file=sys.stderr,
            flush=True,
        )
        emit(
            {
                "type": "error",
                "error": error,
                "message": error,
                "messageType": "Error",
            }
        )
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
