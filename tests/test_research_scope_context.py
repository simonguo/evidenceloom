"""Coverage follows the requested run, not the number of completed reports."""

from copy import deepcopy
from unittest.mock import MagicMock

import pytest

from tradingagents.agents.managers.portfolio_manager import create_portfolio_manager
from tradingagents.agents.managers.research_manager import create_research_manager
from tradingagents.agents.researchers.bear_researcher import create_bear_researcher
from tradingagents.agents.researchers.bull_researcher import create_bull_researcher
from tradingagents.agents.risk_mgmt.aggressive_debator import create_aggressive_debator
from tradingagents.agents.risk_mgmt.conservative_debator import create_conservative_debator
from tradingagents.agents.risk_mgmt.neutral_debator import create_neutral_debator
from tradingagents.agents.trader.trader import create_trader
from tradingagents.agents.utils.research_scope import (
    research_report,
    research_scope_context,
    selected_research,
)
from tradingagents.graph.propagation import Propagator


def state(roles):
    value = Propagator().create_initial_state("FICT", "2026-01-09")
    value["run_settings"] = {"analysts": roles}
    value["market_report"] = "A dated technical observation [E:example]"
    return value


def test_unselected_report_is_not_a_failed_input_but_selected_missing_report_is():
    value = state(["market", "news"])
    assert "not requested" in research_report(value, "social", "Sentiment report")
    assert research_report(value, "news", "News report") == "News report was not produced."
    assert research_report(value, "market", "Market report") == value["market_report"]
    assert "Technical market research, News research." in research_scope_context(value)
    assert selected_research(value) == {"market", "news"}


@pytest.mark.parametrize("roles", [None, [], "market", ["unknown"], ["market", None], [{}]])
def test_unknown_scope_is_not_inferred_from_existing_or_missing_reports(roles):
    value = state(roles)
    assert selected_research(value) is None
    assert "not recorded reliably" in research_scope_context(value)
    assert "not produced" in research_report(value, "news", "News report")
    assert "not requested" not in research_report(value, "news", "News report")


def test_full_requested_scope_does_not_claim_reports_succeeded():
    value = state(["market", "news", "social", "fundamentals"])
    context = research_scope_context(value)
    assert "Outside requested scope" not in context
    assert "not source evidence or proof of successful research" in context
    assert "not produced" in research_report(value, "fundamentals", "Fundamentals report")


def test_unexpected_existing_report_is_preserved_for_review_not_hidden():
    value = state(["market"])
    value["news_report"] = "Unexpected but supplied source material."
    assert research_report(value, "news", "News report") == value["news_report"]
    assert selected_research(value) == {"market"}


@pytest.mark.parametrize(
    "factory",
    [
        create_bull_researcher,
        create_bear_researcher,
        create_research_manager,
        create_trader,
        create_aggressive_debator,
        create_conservative_debator,
        create_neutral_debator,
        create_portfolio_manager,
    ],
)
def test_all_synthesis_roles_receive_the_actual_scope_in_their_existing_call(factory):
    value = state(["market"])
    original = deepcopy(value)
    llm = MagicMock()
    llm.with_structured_output.side_effect = NotImplementedError
    llm.invoke.return_value.content = "Rating: Hold\nTechnical observations remain mixed."
    factory(llm)(value)
    prompt = llm.invoke.call_args.args[0]
    if isinstance(prompt, list):
        prompt = "\n".join(message["content"] for message in prompt)
    assert "Requested research scope: Technical market research." in prompt
    assert (
        "Outside requested scope: Fundamentals research, News research, Sentiment research."
        in prompt
    )
    assert "Based on a comprehensive analysis" not in prompt
    assert "News report was not produced" not in prompt
    assert "News brief was not produced" not in prompt
    assert value == original
    llm.invoke.assert_called_once()
