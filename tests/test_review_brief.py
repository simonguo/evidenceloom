"""User-facing withheld decisions retain the deterministic REVIEW gate."""

from copy import deepcopy
from unittest.mock import patch

import pytest

from tests.test_research_readiness import FETCHED, fictional_bundle
from tradingagents.agents.utils.rating import extract_rating
from tradingagents.dataflows.config import run_config
from tradingagents.evidence import (
    EvidenceLedger,
    analyst_evidence,
    capture_evidence,
    observe_attempt,
)
from tradingagents.research.readiness import (
    REASONS,
    assess_readiness,
    validate_readiness,
    withheld_decision,
)
from tradingagents.research.review_brief import REASON_LABELS


def unavailable_market_assessment():
    return {
        "checks": [
            {
                "key": key,
                "required": True,
                "status": "unavailable",
                "reason_codes": reasons,
                "evidence_ids": ["ev-" + "a" * 32],
            }
            for key, reasons in [
                ("market_verification", ["provider_unavailable", "verification_quality_unknown"]),
                ("indicator_warmup", ["provider_unavailable", "verification_quality_unknown"]),
                ("selected_sources.market", ["provider_unavailable", "unknown_source_provenance"]),
            ]
        ]
    }


@pytest.mark.parametrize("language", ["zh", "English"])
def test_market_outage_has_one_explanation_and_actionable_recovery(language):
    assessment = unavailable_market_assessment()
    original = deepcopy(assessment)
    text = withheld_decision(assessment, output_language=language)
    assert text.count("\n- ") == 1
    assert (
        "行情数据未能获取" if language == "zh" else "Market data could not be retrieved"
    ) in text
    assert (
        "数据源设置与连接" if language == "zh" else "data-source settings and connection"
    ) in text
    assert "[E:ev-" + "a" * 32 + "]" in text
    assert extract_rating(text) == "REVIEW"
    assert assessment == original


@pytest.mark.parametrize("language", ["zh", "English"])
def test_recorded_market_failure_stays_review_with_all_receipts_saved(tmp_path, language):
    evidence, policy = fictional_bundle(tmp_path, snapshot=False)
    ledger = EvidenceLedger.restore(evidence, tmp_path)

    def unavailable():
        observe_attempt("yfinance", "unavailable")
        return "DATA_UNAVAILABLE: fictional provider failure; no prices supplied."

    with patch("tradingagents.evidence.ledger._utc_now", return_value=FETCHED):
        with ledger.bind(), analyst_evidence("market"):
            capture_evidence(
                "get_verified_market_snapshot",
                {"symbol": "FICT", "curr_date": "2026-01-09"},
                unavailable,
            )
            capture_evidence(
                "get_stock_data",
                {"symbol": "FICT", "start_date": "2025-01-09", "end_date": "2026-01-09"},
                unavailable,
            )
    evidence = ledger.bundle()
    assessment = assess_readiness(evidence, policy)
    original = deepcopy((assessment, evidence))
    text = withheld_decision(assessment, output_language=language)
    assert not assessment["recommendation_allowed"]
    assert text.count("\n- ") == 1
    assert f"[E:{evidence['records'][0]['id']}]" in text
    validate_readiness(assessment, evidence, rating="REVIEW", final_text=text)
    assert (assessment, evidence) == original
    assert len(evidence["records"]) == 2


@pytest.mark.parametrize("language", ["zh", "English"])
@pytest.mark.parametrize("additional_gap", ["historical", "conflict", "news", "identity"])
def test_market_outage_does_not_hide_other_reasons(language, additional_gap):
    assessment = unavailable_market_assessment()
    unsafe_requests = ()
    if additional_gap == "identity":
        unsafe_requests = ("ev-" + "b" * 32,)
        expected = ("核对证券代码和交易所", "Check the symbol and exchange")
    elif additional_gap == "conflict":
        assessment["checks"][0]["reason_codes"].append("conflicting_daily_rows")
        expected = ("同一天的行情存在冲突", "daily market observations conflict")
    else:
        key, reason, expected = (
            (
                "temporal_availability",
                "historical_availability_unknown",
                ("当时披露时间", "publication times"),
            )
            if additional_gap == "historical"
            else ("selected_sources.news", "missing_selected_source", ("新闻", "News sources"))
        )
        assessment["checks"].append(
            {
                "key": key,
                "required": True,
                "status": "unknown",
                "reason_codes": [reason],
                "evidence_ids": [],
            }
        )
    original = deepcopy(assessment)
    text = withheld_decision(assessment, output_language=language, unsafe_requests=unsafe_requests)
    assert expected[language != "zh"] in text
    assert (
        "数据源设置与连接" if language == "zh" else "data-source settings and connection"
    ) not in text
    assert extract_rating(text) == "REVIEW"
    assert assessment == original


def test_thin_history_explains_the_gap_in_chinese_without_advisory_noise(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, row_count=20)
    assessment = assess_readiness(evidence, policy)
    original = deepcopy(assessment)
    text = withheld_decision(assessment, output_language="简体中文")
    assert "历史行情不足以计算所需指标" in text
    assert "下一步" in text
    assert "补齐并核对以上资料后重新分析" in text
    assert "交易日历" not in text
    assert "数据版本" not in text
    assert not any(code in text for code in REASONS)
    assert extract_rating(text) == "REVIEW"
    assert assessment == original
    validate_readiness(assessment, evidence, rating="REVIEW", final_text=text)


def test_historical_review_names_the_time_limitation_and_preserves_real_references(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, historical=True)
    assessment = assess_readiness(evidence, policy)
    text = withheld_decision(assessment, output_language="zh")
    assert "无法确认资料在研究日期当时已公开" in text
    assert "先取得能核对当时披露时间的资料" in text
    assert "新建以今天为研究日期的分析" in text
    assert "其余资料缺口仍需核对" in text
    assert f"[E:{evidence['records'][0]['id']}]" in text
    assert extract_rating(text) == "REVIEW"
    validate_readiness(assessment, evidence, rating="REVIEW", final_text=text)


def test_historical_guidance_is_localized_and_does_not_change_the_saved_assessment(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, historical=True)
    assessment = assess_readiness(evidence, policy)
    original = deepcopy(assessment)
    text = withheld_decision(assessment)
    assert "obtain sources with publication times" in text
    assert "new analysis dated today" in text
    assert "other input gaps still need review" in text
    assert assessment == original
    validate_readiness(assessment, evidence, rating="REVIEW", final_text=text)


@pytest.mark.parametrize("required,status", [(False, "unknown"), (True, "passed")])
def test_nonblocking_historical_checks_do_not_redirect_current_research(required, status):
    assessment = {
        "checks": [
            {
                "key": "temporal_availability",
                "required": required,
                "status": status,
                "reason_codes": ["historical_availability_unknown"],
                "evidence_ids": [],
            }
        ]
    }
    for language in ("zh", "English"):
        text = withheld_decision(assessment, output_language=language)
        assert "今天" not in text and "dated today" not in text


def test_duplicate_market_failures_are_not_repeated_as_indicator_failures(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, snapshot=False)
    text = withheld_decision(assess_readiness(evidence, policy), output_language="zh")
    assert text.count("缺少经过核对的行情") == 1
    assert "技术指标：" not in text
    assert "市场资料" in text
    assert "未获取到该项研究资料" in text


def test_review_reports_a_checked_market_observation_while_news_is_missing(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, selected=("market", "news"))
    assessment = assess_readiness(evidence, policy)
    text = withheld_decision(assessment, evidence=evidence, output_language="zh")
    assert not assessment["recommendation_allowed"]
    assert "已确认的行情观察" in text
    assert "日线为 2026-01-08" in text
    assert "收盘值高于本轮计算的同日 50 日均线" in text
    assert "新闻" in text
    assert f"[E:{evidence['records'][0]['id']}]" in text
    validate_readiness(assessment, evidence, rating="REVIEW", final_text=text)
    unsafe = withheld_decision(
        assessment, evidence=evidence, unsafe_requests=["unsafe"], output_language="zh"
    )
    assert "已确认的行情观察" not in unsafe


def test_review_does_not_promote_unconfirmed_historical_price_as_a_current_finding(tmp_path):
    evidence, policy = fictional_bundle(tmp_path, historical=True)
    text = withheld_decision(
        assess_readiness(evidence, policy), evidence=evidence, output_language="zh"
    )
    assert "已确认的行情观察" not in text
    assert extract_rating(text) == "REVIEW"


def test_known_failure_reasons_all_have_plain_language_descriptions():
    assert set(REASON_LABELS) == REASONS
    for reason in REASONS:
        assessment = {
            "checks": [
                {
                    "key": "market_verification",
                    "required": True,
                    "status": "unknown",
                    "reason_codes": [reason],
                    "evidence_ids": [],
                }
            ]
        }
        for language in ("English", "zh"):
            text = withheld_decision(assessment, output_language=language)
            assert reason not in text
            assert extract_rating(text) == "REVIEW"
    assert "Next step" in withheld_decision(assessment)


@pytest.mark.parametrize(
    "language,heading", [("English", "Recommendation withheld"), ("zh", "暂不形成买卖建议")]
)
@pytest.mark.parametrize("mode", ["missing_contract", "thin_inputs", "unsafe_request", "both"])
def test_graph_uses_localized_brief_for_every_withheld_path(
    tmp_path, monkeypatch, language, heading, mode
):
    from tradingagents.graph import setup
    from tradingagents.graph.conditional_logic import ConditionalLogic
    from tests.test_graph_runtime import ScriptedModel

    evidence, policy = fictional_bundle(
        tmp_path, row_count=2 if mode in {"thin_inputs", "both"} else 250
    )
    calls = []

    def manager(state):
        calls.append(True)
        return {"final_rating": "Buy", "final_trade_decision": "Rating: Buy"}

    monkeypatch.setattr(setup, "create_portfolio_manager", lambda model: manager)
    monkeypatch.setattr(setup, "get_stream_writer", lambda: lambda _: None)
    if mode in {"unsafe_request", "both"}:
        monkeypatch.setattr(
            setup, "unsafe_effective_request_ids", lambda bundle: [evidence["records"][0]["id"]]
        )
    model = ScriptedModel(structured=True)
    workflow = setup.GraphSetup(model, model, {}, ConditionalLogic()).setup_graph(["market"])
    state = {"risk_debate_state": {}}
    if mode != "missing_contract":
        state.update(evidence_bundle=evidence, research_readiness_policy=policy)
    with run_config({"output_language": language}):
        result = workflow.nodes["Portfolio Manager"].runnable.invoke(state)
    text = result["final_trade_decision"]
    assert heading in text
    assert calls == []
    assert result["final_rating"] == extract_rating(text) == "REVIEW"
    assert result["risk_debate_state"]["judge_decision"] == text
    if mode in {"unsafe_request", "both"}:
        assert (
            "核对证券代码和交易所" if language == "zh" else "Check the symbol and exchange"
        ) in text
    if mode in {"thin_inputs", "both"}:
        assert ("历史行情不足" if language == "zh" else "price history is too short") in text
    if "research_readiness" in result:
        validate_readiness(result["research_readiness"], evidence, rating="REVIEW", final_text=text)
