"""Exercise unavailable notices through production adapters and evidence routing."""

import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from tradingagents.dataflows import alpha_vantage_news, date_window, interface, yfinance_news
from tradingagents.dataflows.config import run_config
from tradingagents.dataflows.errors import NoMarketDataError, UnavailableData
from tradingagents.evidence import EvidenceLedger, analyst_evidence

pytestmark = pytest.mark.unit


@pytest.mark.parametrize("global_news", [False, True])
def test_actual_unavailable_news_adapter_reaches_configured_source(
    monkeypatch, tmp_path, global_news
):
    monkeypatch.setattr(
        yfinance_news.yf, "Ticker", lambda _: SimpleNamespace(get_news=lambda **kw: [])
    )
    monkeypatch.setattr(yfinance_news.yf, "Search", lambda **kw: SimpleNamespace(news=[]))
    fallback = Mock(
        return_value=json.dumps(
            {"feed": [{"title": "Fictional fallback article", "time_published": "20240102T120000"}]}
        )
    )
    monkeypatch.setattr(alpha_vantage_news, "_make_api_request", fallback)
    method = "get_global_news" if global_news else "get_news"
    ledger = EvidenceLedger("FICT", "2024-01-02", {"selected_analysts": ["news"]}, tmp_path)
    with (
        ledger.bind(),
        analyst_evidence("news"),
        run_config(
            {
                "tool_vendors": {method: "yfinance,alpha_vantage"},
                "global_news_queries": ["fictional query"],
            }
        ),
    ):
        text = (
            interface.route_to_vendor(method, "2024-01-02", 7, 3)
            if global_news
            else interface.route_to_vendor(method, "FICT", "2024-01-01", "2024-01-02")
        )
    assert "Fictional fallback article" in text
    fallback.assert_called_once()
    bundle = ledger.bundle()
    record = bundle["records"][0]
    assert (
        record["status"] == "partial"
    )  # Retain the failed attempt; do not rewrite input eligibility.
    assert [s["provider"] for s in record["sources"]] == ["yfinance", "alpha_vantage"]
    assert any(
        a["provider"] == "yfinance" and a["status"] == "unavailable" for a in record["attempts"]
    )
    source = record["sources"][-1]
    data = json.loads(bundle["artifacts"][source["data_sha256"]]["payload"])
    assert data["articles"][0]["title"] == "Fictional fallback article"


def test_actual_malformed_alpha_response_reaches_yahoo(monkeypatch):
    monkeypatch.setattr(
        alpha_vantage_news, "_make_api_request", lambda *args: "malformed opaque response"
    )
    request = Mock(
        return_value=[{"title": "Fictional Yahoo article", "providerPublishTime": 1704196800}]
    )
    monkeypatch.setattr(yfinance_news.yf, "Ticker", lambda _: SimpleNamespace(get_news=request))
    with run_config({"tool_vendors": {"get_news": "alpha_vantage,yfinance"}}):
        result = interface.route_to_vendor("get_news", "FICT", "2024-01-01", "2024-01-02")
    assert "Fictional Yahoo article" in result and "opaque response" not in result
    request.assert_called_once()


@pytest.mark.parametrize("day,historical", [("2024-01-02", False), ("2024-01-01", True)])
def test_insider_data_fallback_preserves_the_historical_guard(monkeypatch, day, historical):
    monkeypatch.setattr(date_window, "get_current_date", lambda: "2024-01-02")
    request = Mock(return_value={"unexpected": "opaque response"})
    monkeypatch.setattr(alpha_vantage_news, "_make_api_request", request)
    fallback = Mock(return_value="Fictional insider response")
    monkeypatch.setitem(interface.VENDOR_METHODS["get_insider_transactions"], "yfinance", fallback)
    with run_config({"tool_vendors": {"get_insider_transactions": "alpha_vantage,yfinance"}}):
        result = interface.route_to_vendor("get_insider_transactions", "FICT", day)
    if historical:
        request.assert_not_called()
        fallback.assert_not_called()
        assert "withheld" in result.lower()
    else:
        request.assert_called_once()
        fallback.assert_called_once_with("FICT", day)
        assert result == "Fictional insider response"


@pytest.mark.parametrize(
    "result",
    [
        "## News\nA fictional publisher says the prior forecast is unavailable.",
        "HISTORICAL_WITHHELD: live figures withheld for this date.",
        "No news found for FICT between 2024-01-01 and 2024-01-02",
    ],
)
def test_prose_withholding_and_confirmed_empty_are_not_unavailable_markers(monkeypatch, result):
    fallback = Mock(side_effect=AssertionError("must not infer failure from prose"))
    monkeypatch.setitem(
        interface.VENDOR_METHODS,
        "get_news",
        {"yfinance": lambda *a: result, "alpha_vantage": fallback},
    )
    with run_config({"tool_vendors": {"get_news": "yfinance,alpha_vantage"}}):
        assert interface.route_to_vendor("get_news", "FICT", "2024-01-01", "2024-01-02") == result
    fallback.assert_not_called()


def test_notice_preserves_direct_string_contract_and_never_adds_unconfigured_vendor(monkeypatch):
    notice = UnavailableData("<Yahoo Finance news unavailable: window not covered>")
    fallback = Mock(side_effect=AssertionError("unconfigured source"))
    monkeypatch.setitem(
        interface.VENDOR_METHODS,
        "get_news",
        {"yfinance": lambda *a: notice, "alpha_vantage": fallback},
    )
    with run_config({"tool_vendors": {"get_news": "yfinance"}}):
        result = interface.route_to_vendor("get_news", "FICT", "2024-01-01", "2024-01-02")
    assert result == notice and isinstance(result, str)
    assert json.loads(json.dumps(result)) == str(notice)
    fallback.assert_not_called()


def test_later_empty_source_does_not_turn_failure_into_an_absence(monkeypatch):
    notice = UnavailableData("DATA_UNAVAILABLE: primary coverage could not be established.")

    def empty(*args):
        raise NoMarketDataError("FICT")

    monkeypatch.setitem(
        interface.VENDOR_METHODS,
        "get_news",
        {"yfinance": lambda *a: notice, "alpha_vantage": empty},
    )
    with run_config({"tool_vendors": {"get_news": "yfinance,alpha_vantage"}}):
        assert interface.route_to_vendor("get_news", "FICT", "2024-01-01", "2024-01-02") == notice


def test_fundamentals_skip_mainland_only_vendor_for_hong_kong_but_keep_beijing(monkeypatch):
    akshare = Mock(return_value="Mainland fundamentals")
    yahoo = Mock(return_value="Hong Kong fundamentals")
    monkeypatch.setitem(
        interface.VENDOR_METHODS, "get_fundamentals", {"akshare": akshare, "yfinance": yahoo}
    )
    day = "2024-01-02"
    with run_config({"data_vendors": {"fundamental_data": "akshare,yfinance"}}):
        assert (
            interface.route_to_vendor("get_fundamentals", "1810.HK", day)
            == "Hong Kong fundamentals"
        )
        assert (
            interface.route_to_vendor("get_fundamentals", "430047.BJ", day)
            == "Mainland fundamentals"
        )
    akshare.assert_called_once_with("430047.BJ", day)
    yahoo.assert_called_once_with("1810.HK", day)
