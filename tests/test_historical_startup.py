"""Past research must not wait for reviews that its input cutoff cannot admit."""

from datetime import datetime
import json
from pathlib import Path
from unittest.mock import Mock

import pytest

from tests.test_graph_runtime import ScriptedModel, _graph
from tests.test_graph_runtime import offline as offline
from tests.test_research_memory_pipeline import initial_decision
from tradingagents.graph import research_memory, trading_graph


def _freeze_start(monkeypatch, started):
    class LocalMoment(datetime):
        def astimezone(self, tz=None):
            return self if tz is None else super().astimezone(tz)

    class FrozenClock(datetime):
        @classmethod
        def now(cls, tz=None):
            return LocalMoment.fromisoformat(started)

    monkeypatch.setattr(trading_graph, "datetime", FrozenClock)


@pytest.mark.parametrize(
    ("started", "analysis_date", "review_expected"),
    [
        ("2026-01-17T12:00:00+00:00", "2026-01-16", False),
        ("2026-01-17T12:00:00+00:00", "2026-01-17", True),
        # The input cutoff is UTC, even though the research calendar is local.
        ("2026-01-17T00:30:00+08:00", "2026-01-16", True),
        ("2026-01-16T23:30:00-08:00", "2026-01-16", False),
    ],
)
def test_startup_only_reviews_when_new_lessons_can_enter_the_input_window(
    tmp_path, monkeypatch, offline, started, analysis_date, review_expected
):
    _freeze_start(monkeypatch, started)
    model = ScriptedModel()
    graph = _graph(tmp_path, monkeypatch, model)
    # Exercise the real selector with a saved, independently replayable lesson.
    fixture = json.loads(
        (Path(__file__).parent / "fixtures" / "memory_bundle_v1.json").read_text()
    )
    lesson = fixture["input_snapshot"]["decisions"][0]
    store = graph._research_memory().store
    store.record_decision(lesson)
    before = store.list_decisions()
    review = Mock()
    if not review_expected:
        review.side_effect = AssertionError("Late review must not delay historical research")
    monkeypatch.setattr(graph, "_resolve_pending_entries", review)

    state = graph.create_run_state(lesson["decision"]["instrument"], analysis_date)

    assert review.call_count == int(review_expected)
    selected = state["research_memory"]["input_snapshot"]
    assert selected["decisions"] == [lesson]
    assert state["past_context"] == selected["context_artifact"]["payload"]
    assert state["run_settings"]["memory_input_sha256"] == selected["context_sha256"]
    assert store.list_decisions() == before
    assert model.calls == []
    graph._validate_frozen_state(state)


def test_skipped_pending_review_remains_available_to_a_later_current_run(
    tmp_path, monkeypatch, offline
):
    _freeze_start(monkeypatch, "2026-01-17T12:00:00+00:00")
    graph = _graph(tmp_path, monkeypatch, ScriptedModel())
    store = graph._research_memory().store
    pending = store.record_decision(initial_decision())
    evaluate = Mock(return_value={"outcome": None})
    monkeypatch.setattr(research_memory, "evaluate_decision", evaluate)

    historical = graph.create_run_state("ASSET.TEST", "2026-01-16")
    evaluate.assert_not_called()
    assert historical["research_memory"]["input_snapshot"]["decisions"] == []
    assert store.load_decision(pending["run_id"]) == pending

    graph.create_run_state("ASSET.TEST", "2026-01-17")
    evaluate.assert_called_once_with(pending)
    assert store.load_decision(pending["run_id"]) == pending
