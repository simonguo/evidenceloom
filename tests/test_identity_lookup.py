"""Identity preparation makes one bounded request and never accepts a fuzzy issuer."""

import io
import json
from urllib.parse import parse_qs, urlparse
from unittest.mock import Mock

import pytest

from tradingagents.dataflows import instrument_identity
from tradingagents.agents.utils.agent_utils import resolve_instrument_identity

pytestmark = pytest.mark.unit


def response(monkeypatch, payload):
    body = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
    stream = io.BytesIO(body)
    request = Mock(return_value=stream)
    monkeypatch.setattr(instrument_identity, "urlopen", request)
    return request, stream


def test_only_exact_symbol_supplies_selected_identity_fields(monkeypatch):
    request, stream = response(
        monkeypatch,
        {
            "quotes": [
                {"symbol": "FICT.L", "longname": "Wrong exchange"},
                {
                    "symbol": "FICT",
                    "longname": "Fictional Company",
                    "sector": "Industrials",
                    "quoteType": "EQUITY",
                    "opaque": "discard",
                },
                {"symbol": "OTHER", "longname": "Wrong issuer"},
            ]
        },
    )
    assert instrument_identity.fetch_identity_info("FICT") == {
        "longName": "Fictional Company",
        "sector": "Industrials",
        "quoteType": "EQUITY",
    }
    request.assert_called_once()
    assert request.call_args.kwargs == {"timeout": 5}
    url = urlparse(request.call_args.args[0].full_url)
    assert url.scheme == "https" and url.netloc == "query1.finance.yahoo.com"
    assert parse_qs(url.query) == {
        "q": ["FICT"],
        "quotesCount": ["6"],
        "newsCount": ["0"],
        "enableFuzzyQuery": ["false"],
    }
    assert stream.closed


@pytest.mark.parametrize(
    "payload",
    [
        {"quotes": [{"symbol": "FICT.L", "longname": "Wrong issuer"}]},
        {"quotes": [{"symbol": "FICT", "longname": "One"}, {"symbol": "FICT", "longname": "Two"}]},
        {"quotes": None},
        {"unrelated": []},
        [],
        b"invalid JSON",
        b" " * (instrument_identity.MAX_IDENTITY_BYTES + 1),
    ],
)
def test_missing_ambiguous_malformed_and_oversize_responses_fail_open(monkeypatch, payload):
    resolve_instrument_identity.cache_clear()
    _, stream = response(monkeypatch, payload)
    assert resolve_instrument_identity("FICT") == {}
    assert stream.closed
    assert resolve_instrument_identity.cache_info().currsize == 0


def test_timeout_does_not_start_more_requests_or_poison_cache(monkeypatch):
    resolve_instrument_identity.cache_clear()
    request = Mock(side_effect=TimeoutError("fictional stalled lookup"))
    monkeypatch.setattr(instrument_identity, "urlopen", request)
    assert resolve_instrument_identity("FICT") == {}
    request.assert_called_once()
    assert resolve_instrument_identity.cache_info().currsize == 0
    response(monkeypatch, {"quotes": [{"symbol": "FICT", "shortname": "Recovered Company"}]})
    identity = resolve_instrument_identity("FICT")
    assert identity == {"company_name": "Recovered Company"}
    identity["company_name"] = "Caller mutation"
    assert resolve_instrument_identity("FICT")["company_name"] == "Recovered Company"
    resolve_instrument_identity.cache_clear()
