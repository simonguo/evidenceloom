"""A compiled graph keeps the final recommendation gate during a full rerun."""

import pytest
from langchain_core.messages import AIMessage

from tests.test_graph_runtime import ScriptedModel
from tests.test_research_readiness import fictional_bundle
from tradingagents.graph import setup
from tradingagents.graph.conditional_logic import ConditionalLogic
from tradingagents.graph.propagation import Propagator
from tradingagents.research.readiness import assess_readiness, validate_readiness


@pytest.mark.parametrize("rows, expected, calls", [(2, "REVIEW", 0), (250, "Overweight", 8)])
def test_compiled_graph_routes_collected_inputs_without_changing_the_gate(
    tmp_path, monkeypatch, rows, expected, calls
):
    evidence, policy = fictional_bundle(tmp_path, row_count=rows)
    monkeypatch.setattr(
        setup,
        "create_market_analyst",
        lambda _: (
            lambda state: {
                "market_report": "Preserved fictional analyst report",
                "messages": [AIMessage(content="Available research")],
            }
        ),
    )
    model = ScriptedModel(structured=True)
    workflow = setup.GraphSetup(model, model, {}, ConditionalLogic()).setup_graph(["market"])
    state = Propagator().create_initial_state("FICT", "2026-01-09")
    state.update(evidence_bundle=evidence, research_readiness_policy=policy)
    result = workflow.compile().invoke(state)
    assert result["final_rating"] == expected
    assert len(model.calls) == calls
    assert result["market_report"] == "Preserved fictional analyst report"
    assert bool(result["investment_plan"]) == bool(calls)
    assert bool(result["trader_investment_plan"]) == bool(calls)
    assert bool(result["risk_debate_state"]["history"]) == bool(calls)
    assert set(result["output_quality"]) == (
        {"research_manager", "trader", "portfolio_manager"} if calls else set()
    )
    validate_readiness(
        result["research_readiness"],
        result["evidence_bundle"],
        rating=expected,
        final_text=result["final_trade_decision"],
    )


def test_permitted_input_check_still_blocks_unsafe_effective_requests(tmp_path, monkeypatch):
    evidence, policy = fictional_bundle(tmp_path)
    monkeypatch.setattr(
        setup,
        "create_market_analyst",
        lambda _: (
            lambda state: {
                "market_report": "Available research",
                "messages": [AIMessage(content="Available research")],
            }
        ),
    )
    monkeypatch.setattr(setup, "unsafe_effective_request_ids", lambda _: ["unsafe-request"])
    model = ScriptedModel(structured=True)
    state = Propagator().create_initial_state("FICT", "2026-01-09")
    state.update(evidence_bundle=evidence, research_readiness_policy=policy)
    result = (
        setup.GraphSetup(model, model, {}, ConditionalLogic())
        .setup_graph(["market"])
        .compile()
        .invoke(state)
    )
    assert result["research_readiness"]["recommendation_allowed"]
    assert result["final_rating"] == "REVIEW"
    assert not model.calls


def test_permitted_synthesis_resumes_without_repeating_completed_roles(tmp_path, monkeypatch):
    from langgraph.checkpoint.memory import InMemorySaver

    evidence, policy = fictional_bundle(tmp_path)
    analyst_calls = []

    def analyst(state):
        analyst_calls.append(True)
        return {"market_report": "Available research", "messages": [AIMessage(content="Ready")]}

    monkeypatch.setattr(setup, "create_market_analyst", lambda _: analyst)
    model = ScriptedModel(structured=True, fail_at=5)
    graph = (
        setup.GraphSetup(model, model, {}, ConditionalLogic())
        .setup_graph(["market"])
        .compile(checkpointer=InMemorySaver())
    )
    state = Propagator().create_initial_state("FICT", "2026-01-09")
    state.update(evidence_bundle=evidence, research_readiness_policy=policy)
    config = {"configurable": {"thread_id": "permitted-resume"}}
    with pytest.raises(RuntimeError, match="provider unavailable"):
        graph.invoke(state, config)
    saved = graph.get_state(config).values
    assert saved["research_readiness"]["recommendation_allowed"]
    assert set(saved["output_quality"]) == {"research_manager", "trader"}

    events = list(graph.stream(None, config, stream_mode=["custom", "values"]))
    started = [
        chunk["agent"] for mode, chunk in events if mode == "custom" and chunk.get("agent_started")
    ]
    assert started == [
        "Aggressive Analyst",
        "Conservative Analyst",
        "Neutral Analyst",
        "Portfolio Manager",
    ]
    result = graph.get_state(config).values
    assert result["final_rating"] == "Overweight"
    assert result["research_readiness"] == saved["research_readiness"]
    assert set(result["output_quality"]) == {"research_manager", "trader", "portfolio_manager"}
    assert len(model.calls) == 9  # eight successful calls plus the original failure
    assert len(analyst_calls) == 1


@pytest.mark.parametrize("missing", ["research_readiness_policy", "evidence_bundle"])
def test_saved_ready_assessment_without_original_inputs_cannot_start_synthesis(
    tmp_path, monkeypatch, missing
):
    evidence, policy = fictional_bundle(tmp_path)
    monkeypatch.setattr(
        setup,
        "create_market_analyst",
        lambda _: (
            lambda state: {
                "market_report": "Saved report",
                "messages": [AIMessage(content="Ready")],
            }
        ),
    )
    state = Propagator().create_initial_state("FICT", "2026-01-09")
    state.update(
        evidence_bundle=evidence,
        research_readiness_policy=policy,
        research_readiness=assess_readiness(evidence, policy),
    )
    state.pop(missing)
    model = ScriptedModel(structured=True)
    result = (
        setup.GraphSetup(model, model, {}, ConditionalLogic())
        .setup_graph(["market"])
        .compile()
        .invoke(state)
    )
    assert result["final_rating"] == "REVIEW"
    assert not model.calls


def test_full_rerun_completes_synthesis_with_incomplete_inputs(tmp_path, monkeypatch):
    evidence, policy = fictional_bundle(tmp_path, row_count=2)
    monkeypatch.setattr(
        setup,
        "create_market_analyst",
        lambda _: (
            lambda state: {
                "market_report": "New market report",
                "messages": [AIMessage(content="New research")],
            }
        ),
    )
    model = ScriptedModel(structured=True)
    workflow = (
        setup.GraphSetup(model, model, {}, ConditionalLogic())
        .setup_graph(["market"], full_research=True)
        .compile()
    )
    state = Propagator().create_initial_state("FICT", "2026-01-09")
    state.update(evidence_bundle=evidence, research_readiness_policy=policy)
    started = []
    for mode, chunk in workflow.stream(state, stream_mode=["custom", "values"]):
        if mode == "custom" and chunk.get("agent_started"):
            started.append(chunk["agent"])
        if mode == "values":
            result = chunk

    assert started == [
        "Bull Researcher",
        "Bear Researcher",
        "Research Manager",
        "Trader",
        "Aggressive Analyst",
        "Conservative Analyst",
        "Neutral Analyst",
        "Portfolio Manager",
    ]
    assert len(model.calls) == 7
    assert result["market_report"] == "New market report"
    assert result["final_rating"] == "REVIEW"
    assert not result["research_readiness"]["recommendation_allowed"]
    validate_readiness(
        result["research_readiness"],
        result["evidence_bundle"],
        rating="REVIEW",
        final_text=result["final_trade_decision"],
    )
