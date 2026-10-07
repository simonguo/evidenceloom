"""Do not request prices before enough elapsed daily rows can possibly exist."""

from copy import deepcopy
from unittest.mock import Mock

import pandas as pd
import pytest

from tests.test_graph_runtime import ScriptedModel, _graph
from tests.test_graph_runtime import offline as offline
from tests.test_historical_startup import _freeze_start
from tests.test_memory_target_binding import rehash_contract
from tests.test_research_memory_pipeline import initial_decision
from tradingagents.graph import research_memory
from tradingagents.memory import evaluation, history_adapter
from tradingagents.memory.schema import make_component


@pytest.mark.parametrize(
    ("observed", "requests"),
    [
        ("2026-01-15T10:00:00Z", 0),
        ("2026-01-16T12:00:00Z", 0),
        ("2026-01-17T12:00:00Z", 0),
        ("2026-01-18T23:59:59.999999Z", 0),
        # Two held intervals require three complete observations after Jan 15.
        # Jan 16/17/18 cannot all be elapsed before Jan 19, even for a 24/7 asset.
        ("2026-01-19T00:00:00Z", 2),
    ],
)
def test_request_lower_bound_leaves_pending_record_unchanged(
    tmp_path, monkeypatch, observed, requests
):
    controller = research_memory.ResearchMemory(
        {"memory_log_path": str(tmp_path / "memory.md")}, Mock(), lambda: {}
    )
    pending = controller.store.record_decision(initial_decision())
    monkeypatch.setattr(research_memory, "now_utc", lambda: observed)
    monkeypatch.setattr(evaluation, "now_utc", lambda: observed)
    fetch = Mock(return_value=pd.DataFrame())
    monkeypatch.setattr(history_adapter, "history", fetch)

    controller.settle_pending("ASSET.TEST")

    assert fetch.call_count == requests
    assert controller.store.load_decision(pending["run_id"]) == pending
    controller.reflector.invoke_reference_reflection.assert_not_called()
    if not requests:
        assert not (controller.store.storage_dir / "scheduler-v1").exists()


def test_immature_reviews_do_not_take_the_five_attempt_slots(tmp_path, monkeypatch):
    controller = research_memory.ResearchMemory(
        {"memory_log_path": str(tmp_path / "memory.md")}, Mock(), lambda: {}
    )
    for _ in range(6):
        item = rehash_contract(
            initial_decision(), lambda contract: contract.update(holding_period_days=10000)
        )
        controller.store.record_decision(item)
    due = controller.store.record_decision(initial_decision())
    before = deepcopy(controller.store.list_decisions())
    monkeypatch.setattr(research_memory, "now_utc", lambda: "2026-01-19T00:00:00Z")
    evaluate = Mock(return_value={"outcome": None})
    monkeypatch.setattr(research_memory, "evaluate_decision", evaluate)

    controller.settle_pending("ASSET.TEST")

    evaluate.assert_called_once_with(due)
    assert controller.store.list_decisions() == before


@pytest.mark.parametrize(
    ("observed", "attempts"),
    [("2026-01-19T23:59:59Z", 0), ("2026-01-20T00:00:00Z", 1)],
)
def test_window_begins_after_recorded_utc_date_not_analysis_date(
    tmp_path, monkeypatch, observed, attempts
):
    item = initial_decision()
    item["decision"]["recorded_at"] = "2026-01-16T00:01:00Z"
    item["decision"] = make_component(item["decision"], "decision_sha256")
    item = make_component(item, "snapshot_sha256")
    controller = research_memory.ResearchMemory(
        {"memory_log_path": str(tmp_path / "memory.md")}, Mock(), lambda: {}
    )
    pending = controller.store.record_decision(item)
    monkeypatch.setattr(research_memory, "now_utc", lambda: observed)
    evaluate = Mock(return_value={"outcome": None})
    monkeypatch.setattr(research_memory, "evaluate_decision", evaluate)

    controller.settle_pending("ASSET.TEST")

    assert evaluate.call_count == attempts
    assert controller.store.load_decision(pending["run_id"]) == pending


def test_current_start_uses_saved_context_without_waiting_for_immature_review(
    tmp_path, monkeypatch, offline
):
    _freeze_start(monkeypatch, "2026-01-17T12:00:00+00:00")
    monkeypatch.setattr(research_memory, "now_utc", lambda: "2026-01-17T12:00:00Z")
    model = ScriptedModel()
    graph = _graph(tmp_path, monkeypatch, model)
    store = graph._research_memory().store
    pending = store.record_decision(initial_decision())
    evaluate = Mock(return_value={"outcome": None})
    monkeypatch.setattr(research_memory, "evaluate_decision", evaluate)

    state = graph.create_run_state("ASSET.TEST", "2026-01-17")

    evaluate.assert_not_called()
    assert (
        state["past_context"]
        == state["research_memory"]["input_snapshot"]["context_artifact"]["payload"]
    )
    assert model.calls == []
    graph._validate_frozen_state(state)
    assert store.load_decision(pending["run_id"]) == pending

    # A later current run retries, without replacing or dropping the pending record.
    _freeze_start(monkeypatch, "2026-01-19T12:00:00+00:00")
    monkeypatch.setattr(research_memory, "now_utc", lambda: "2026-01-19T12:00:00Z")
    later = graph.create_run_state("ASSET.TEST", "2026-01-19")
    evaluate.assert_called_once_with(pending)
    graph._validate_frozen_state(later)
    assert store.load_decision(pending["run_id"]) == pending
