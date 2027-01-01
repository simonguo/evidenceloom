"""Decision briefs preserve the actual judgment, evidence and legacy responses."""

from unittest.mock import MagicMock

import pytest

from tradingagents.agents.managers.portfolio_manager import create_portfolio_manager
from tradingagents.agents.schemas import PortfolioDecision, render_pm_decision
from tradingagents.agents.utils.rating import parse_rating
from tradingagents.dataflows.config import run_config
from tradingagents.graph.propagation import Propagator


def decision():
    return PortfolioDecision(
        rating="Hold",
        executive_summary="暂不新增仓位，先确认交付进展。",
        key_reasons=["交付尚未确认 [E:ev-11111111111111111111111111111111]。"],
        main_risks=["若验收继续延迟，当前判断可能过于乐观。"],
        next_steps=["先核对客户验收公告，确认实际交付 [E:ev-11111111111111111111111111111111]。"],
        review_conditions=["客户验收得到确认后，再评估是否提高评级。"],
        investment_thesis="价格信号不能替代客户验收。",
    )


@pytest.mark.parametrize("language", ["Chinese", "简体中文", "zh-CN"])
def test_chinese_brief_keeps_canonical_rating_and_source_citations(language):
    rendered = render_pm_decision(decision(), language)
    assert parse_rating(rendered) == "Hold"
    labels = ["决策摘要", "关键依据", "主要风险", "下一步", "改变判断的条件", "补充分析"]
    assert [rendered.index(label) for label in labels] == sorted(
        rendered.index(label) for label in labels
    )
    assert "[E:ev-11111111111111111111111111111111]" in rendered
    assert "Executive Summary" not in rendered
    assert "目标价" not in rendered and "适用周期" not in rendered


def test_legacy_structured_response_retains_its_original_english_shape():
    old = PortfolioDecision.model_validate(
        {
            "rating": "Sell",
            "executive_summary": "Reduce exposure.",
            "investment_thesis": "The original reason.",
        }
    )
    assert render_pm_decision(old) == (
        "**Rating**: Sell\n\n**Executive Summary**: Reduce exposure.\n\n"
        "**Investment Thesis**: The original reason."
    )
    assert old.next_steps == []


def test_brief_does_not_fill_missing_sections_or_repeat_empty_thesis():
    brief = decision().model_copy(
        update={
            "key_reasons": [],
            "main_risks": ["  "],
            "next_steps": ["  "],
            "investment_thesis": "",
        }
    )
    rendered = render_pm_decision(brief)
    assert "Key Reasons" not in rendered and "Main Risks" not in rendered
    assert "Investment Thesis" not in rendered
    assert "Next Steps" not in rendered
    assert "Review Conditions" in rendered


def test_agent_generates_and_renders_the_brief_in_one_call():
    llm = MagicMock()
    llm.with_structured_output.return_value.invoke.return_value = decision()
    state = Propagator().create_initial_state("FICTIONAL.TEST", "2026-01-05")
    state.update(
        {"investment_plan": "Fictional research", "trader_investment_plan": "Fictional plan"}
    )
    with run_config({"output_language": "简体中文"}):
        result = create_portfolio_manager(llm)(state)
    assert result["final_rating"] == "Hold"
    assert "## 改变判断的条件" in result["final_trade_decision"]
    assert "## 下一步\n\n- 先核对客户验收公告" in result["final_trade_decision"]
    assert result["output_quality"]["portfolio_manager"]["status"] == "validated_schema"
    llm.with_structured_output.return_value.invoke.assert_called_once()
    llm.invoke.assert_not_called()


def test_plain_provider_receives_brief_instructions_without_a_second_summary_call():
    llm = MagicMock()
    llm.with_structured_output.side_effect = NotImplementedError
    llm.invoke.return_value.content = (
        "**Rating**: Hold\n\n## Main Risks\n\nDelivery remains unverified."
    )
    state = Propagator().create_initial_state("FICTIONAL.TEST", "2026-01-05")
    state.update(
        {"investment_plan": "Fictional research", "trader_investment_plan": "Fictional plan"}
    )
    with run_config({"output_language": "English"}):
        result = create_portfolio_manager(llm)(state)
    assert result["final_trade_decision"] == llm.invoke.return_value.content
    prompt = llm.invoke.call_args.args[0]
    assert "Main Risks" in prompt and "Review Conditions" in prompt
    assert "Next Steps" in prompt and "prospective investors" in prompt
    assert "Do not invent prices" in prompt
    llm.invoke.assert_called_once()


def test_next_steps_survive_serialization_with_citations_and_optional_valuation():
    original = decision().model_copy(update={"price_target": 120, "time_horizon": "Two quarters"})
    restored = PortfolioDecision.model_validate_json(original.model_dump_json())
    rendered = render_pm_decision(restored)
    assert "## Next Steps\n\n- " + original.next_steps[0] in rendered
    assert "**Price Target**: 120" in rendered
    assert "**Time Horizon**: Two quarters" in rendered
    assert (
        rendered.index("Main Risks")
        < rendered.index("Next Steps")
        < rendered.index("Review Conditions")
    )
    assert parse_rating(rendered) == "Hold"
