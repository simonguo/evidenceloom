"""The final model gets original captured observations, not just derived prose."""

from copy import deepcopy
from unittest.mock import MagicMock

import pytest

from tests.test_research_readiness import fictional_bundle
from tradingagents.agents.managers.portfolio_manager import create_portfolio_manager
from tradingagents.agents.schemas import PortfolioDecision
from tradingagents.agents.utils import saved_market_context as context
from tradingagents.graph.propagation import Propagator
from tradingagents.evidence import EvidenceLedger, analyst_evidence, capture_evidence


def state_for(bundle):
    state = Propagator().create_initial_state(bundle["instrument"], bundle["analysis_date"])
    state.update(
        evidence_bundle=bundle,
        investment_plan="The price basis is unknown.",
        trader_investment_plan="A model-proposed threshold is not an observation.",
    )
    return state


def test_final_model_receives_original_basis_and_dated_values_without_an_extra_call(tmp_path):
    bundle, _ = fictional_bundle(tmp_path)
    original = deepcopy(bundle)
    record = next(r for r in bundle["records"] if r["tool"] == "get_verified_market_snapshot")
    payload = bundle["artifacts"][record["output_sha256"]]["payload"]
    llm = MagicMock()
    llm.with_structured_output.return_value.invoke.return_value = PortfolioDecision(
        rating="Hold", executive_summary="Wait for stronger evidence.", investment_thesis=""
    )
    create_portfolio_manager(llm)(state_for(bundle))
    prompt = llm.with_structured_output.return_value.invoke.call_args.args[0]
    assert payload in prompt
    assert "provider_raw_ohlcv_auto_adjust_false" in prompt
    assert "The price basis is unknown." in prompt  # conflicting summary remains reviewable
    assert "correct the summary rather than propagating it" in prompt
    assert "hypotheses, not additional source evidence" in prompt
    assert bundle == original
    llm.with_structured_output.return_value.invoke.assert_called_once()
    llm.invoke.assert_not_called()


@pytest.mark.parametrize(
    "field,value", [("company_of_interest", "OTHER"), ("trade_date", "2026-01-08")]
)
def test_another_instrument_or_date_cannot_supply_the_decision_context(tmp_path, field, value):
    bundle, _ = fictional_bundle(tmp_path)
    state = state_for(bundle)
    state[field] = value
    with pytest.raises(ValueError, match="does not match"):
        context.saved_market_context(state)


def test_changed_saved_text_is_rejected_before_calling_the_model(tmp_path):
    bundle, _ = fictional_bundle(tmp_path)
    record = bundle["records"][0]
    bundle["artifacts"][record["output_sha256"]]["payload"] += "Changed source"
    llm = MagicMock()
    with pytest.raises(ValueError, match="Invalid or corrupted"):
        create_portfolio_manager(llm)(state_for(bundle))
    llm.with_structured_output.return_value.invoke.assert_not_called()
    llm.invoke.assert_not_called()


def test_multiple_saved_observations_remain_available_for_comparison(tmp_path):
    bundle, _ = fictional_bundle(tmp_path)
    ledger = EvidenceLedger.restore(bundle, tmp_path)
    with ledger.bind(), analyst_evidence("market"):
        capture_evidence(
            "get_verified_market_snapshot",
            {"symbol": "FICT", "curr_date": "2026-01-09"},
            lambda: "A later source observation disagrees with the first snapshot.",
        )
    bundle = ledger.bundle()
    text = context.saved_market_context(state_for(bundle))
    assert len(bundle["records"]) == 2
    for record in bundle["records"]:
        assert bundle["artifacts"][record["output_sha256"]]["payload"] in text


def test_missing_or_oversized_context_is_explicit_and_never_truncated(tmp_path, monkeypatch):
    assert context.saved_market_context({}) == ""
    empty, _ = fictional_bundle(tmp_path / "empty", snapshot=False)
    assert "No available saved market snapshot" in context.saved_market_context(state_for(empty))
    bundle, _ = fictional_bundle(tmp_path / "full")
    monkeypatch.setattr(context, "MAX_MARKET_CONTEXT_CHARACTERS", 1)
    text = context.saved_market_context(state_for(bundle))
    assert "not quoted here" in text and "exceed" in text
    assert "provider_raw_ohlcv_auto_adjust_false" not in text
