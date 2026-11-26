"""News delivered to analysts must retain usable timestamps and survive bad rows."""

import json
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from tradingagents.dataflows import interface, yfinance_news
from tradingagents.dataflows.config import run_config
from tradingagents.evidence import EvidenceLedger, analyst_evidence

pytestmark = pytest.mark.unit


def deliver(monkeypatch, tmp_path, articles, *, global_news=False, day="2024-01-01"):
    monkeypatch.setattr(
        yfinance_news.yf, "Ticker", lambda _: SimpleNamespace(get_news=lambda **kw: articles)
    )
    monkeypatch.setattr(yfinance_news.yf, "Search", lambda **kw: SimpleNamespace(news=articles))
    ledger = EvidenceLedger("FICT", day, {"selected_analysts": ["news"]}, tmp_path)
    with (
        ledger.bind(),
        analyst_evidence("news"),
        run_config(
            {
                "tool_vendors": {"get_news": "yfinance", "get_global_news": "yfinance"},
                "global_news_queries": ["fictional query"],
            }
        ),
    ):
        text = (
            interface.route_to_vendor("get_global_news", day, 0, 10)
            if global_news
            else interface.route_to_vendor("get_news", "FICT", day, day)
        )
    bundle = ledger.bundle()
    return text, bundle["records"][0], bundle


@pytest.mark.parametrize("global_news", [False, True])
def test_offset_publication_uses_same_utc_day_for_filter_metadata_and_model(
    monkeypatch, tmp_path, global_news
):
    text, record, bundle = deliver(
        monkeypatch,
        tmp_path,
        [
            {
                "content": {
                    "title": "Fictional delivery",
                    "pubDate": "2024-01-02T00:30:00+01:00",
                    "provider": {"displayName": "Fictional publisher"},
                }
            }
        ],
        global_news=global_news,
    )
    assert "Fictional delivery" in text and "Published: 2024-01-01T23:30:00Z" in text
    assert record["status"] == "available"
    source = record["sources"][0]
    assert source["observed_window"] == {"start": "2024-01-01", "end": "2024-01-01"}
    assert source["publication_dates"] == ["2024-01-01T23:30:00Z"]
    original = json.loads(bundle["artifacts"][source["data_sha256"]]["payload"])
    assert original["articles"][0]["publication_time"] == "2024-01-02T00:30:00+01:00"


@pytest.mark.parametrize("global_news", [False, True])
def test_bad_rows_and_optional_fields_do_not_erase_valid_articles(
    monkeypatch, tmp_path, global_news
):
    articles = [
        None,
        {"content": None},
        {"content": {"title": ["bad"]}},
        {"title": " "},
        {
            "content": {
                "title": "Fictional update",
                "pubDate": "2024-01-01T12:00:00Z",
                "provider": None,
                "summary": {"private_debug": "not prose"},
                "canonicalUrl": "malformed",
                "clickThroughUrl": {"url": "https://example.com/story"},
            }
        },
    ]
    text, record, bundle = deliver(monkeypatch, tmp_path, articles, global_news=global_news)
    assert "Fictional update" in text and "Published: 2024-01-01T12:00:00Z" in text
    assert "Skipped 4 malformed entries" in text
    assert "https://example.com/story" in text and "private_debug" not in text
    source = record["sources"][0]
    normalized = json.loads(bundle["artifacts"][source["data_sha256"]]["payload"])
    assert len(normalized["articles"]) == 1
    assert any("4 malformed" in item for item in source["transformations"])


def test_offsetless_time_is_not_presented_as_confirmed_utc(monkeypatch, tmp_path):
    text, record, _ = deliver(
        monkeypatch,
        tmp_path,
        [
            {
                "content": {
                    "title": "Fictional date",
                    "pubDate": "2024-01-01T12:00:00",
                }
            }
        ],
    )
    assert "Published: 2024-01-01T12:00:00 (timezone not supplied" in text
    assert record["sources"][0]["publication_dates"] is None


def test_undated_live_items_are_explicitly_unknown(monkeypatch, tmp_path):
    day = datetime.now(timezone.utc).date().isoformat()
    text, record, _ = deliver(monkeypatch, tmp_path, [{"title": "Fictional undated item"}], day=day)
    assert "Published: unknown" in text
    source = record["sources"][0]
    assert source["publication_dates"] is None and source["observed_window"] is None
    assert not any(
        "unknown dates" in item and "excluded" in item for item in source["transformations"]
    )


@pytest.mark.parametrize("response", [{"unexpected": "not a news list"}, [None, {"content": None}]])
def test_malformed_feed_is_not_reported_as_an_absence(monkeypatch, tmp_path, response):
    text, record, _ = deliver(
        monkeypatch, tmp_path, response, day=datetime.now(timezone.utc).date().isoformat()
    )
    assert record["status"] == "unavailable"
    assert record["attempts"][-1]["status"] == "unavailable"
    assert "no news found" not in text.lower()


def test_negative_offset_future_news_stays_excluded_and_epoch_time_is_shown(monkeypatch, tmp_path):
    text, record, _ = deliver(
        monkeypatch,
        tmp_path,
        [
            {"content": {"title": "FUTURE", "pubDate": "2024-01-01T23:30:00-01:00"}},
            {"title": "Eligible epoch article", "providerPublishTime": 1704110400},
            {"title": "Overflow date", "providerPublishTime": 1e100},
        ],
    )
    assert "FUTURE" not in text and "Overflow date" not in text
    assert "Eligible epoch article" in text and "Published: 2024-01-01T12:00:00Z" in text
    assert record["sources"][0]["publication_dates"] == ["2024-01-01T12:00:00Z"]


def test_malformed_yahoo_response_allows_configured_fallback(monkeypatch, tmp_path):
    monkeypatch.setattr(
        yfinance_news.yf, "Ticker", lambda _: SimpleNamespace(get_news=lambda **kw: [None])
    )
    calls = []

    def fallback(*args):
        calls.append(args)
        return "Fallback news response"

    monkeypatch.setitem(interface.VENDOR_METHODS["get_news"], "alpha_vantage", fallback)
    ledger = EvidenceLedger("FICT", "2024-01-01", {"selected_analysts": ["news"]}, tmp_path)
    with (
        ledger.bind(),
        analyst_evidence("news"),
        run_config({"tool_vendors": {"get_news": "yfinance,alpha_vantage"}}),
    ):
        result = interface.route_to_vendor("get_news", "FICT", "2024-01-01", "2024-01-01")
    assert calls == [("FICT", "2024-01-01", "2024-01-01")]
    assert "Fallback news response" in result
    attempts = ledger.bundle()["records"][0]["attempts"]
    assert {"yfinance", "alpha_vantage"} == {a["provider"] for a in attempts}
    assert any(a["provider"] == "yfinance" and a["status"] == "unavailable" for a in attempts)


def test_hong_kong_name_search_requires_exact_listing_date_and_public_link(monkeypatch, tmp_path):
    ticker, day = "1810.HK", "2024-01-01"
    article = {
        "title": "Dated article about the correct listing",
        "providerPublishTime": 1704110400,
        "relatedTickers": [ticker],
        "link": "https://example.com/company-story",
    }
    calls = []

    def search(query, **kwargs):
        calls.append(query)
        if query == ticker:
            return SimpleNamespace(quotes=[{"symbol": ticker, "longname": "Fictional Corp"}])
        return SimpleNamespace(
            news=[
                article,
                {**article, "title": "Wrong listing", "relatedTickers": ["1811.HK"]},
                {**article, "title": "Undated article", "providerPublishTime": None},
                {**article, "title": "Future article", "providerPublishTime": 1704283200},
                {**article, "title": "Private link", "link": "http://localhost/private"},
            ]
        )

    monkeypatch.setattr(
        yfinance_news.yf, "Ticker", lambda _: SimpleNamespace(get_news=lambda **kw: [])
    )
    monkeypatch.setattr(yfinance_news.yf, "Search", search)
    ledger = EvidenceLedger(ticker, day, {"analysts": ["news"]}, tmp_path)
    with (
        ledger.bind(),
        analyst_evidence("news"),
        run_config({"data_vendors": {"news_data": "yfinance"}}),
    ):
        result = interface.route_to_vendor("get_news", ticker, day, day)
    record = ledger.bundle()["records"][0]
    assert calls == [ticker, "Fictional Corp"]
    assert "Dated article" in result
    assert all(
        title not in result
        for title in ("Wrong listing", "Undated article", "Future article", "Private link")
    )
    assert record["status"] == "available"
    assert record["sources"][0]["publication_dates"] == ["2024-01-01T12:00:00Z"]
