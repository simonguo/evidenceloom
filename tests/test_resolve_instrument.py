import importlib.util
from pathlib import Path
from unittest.mock import patch


def load_resolver():
    path = Path(__file__).resolve().parents[1] / "frontend" / "server" / "resolve_instrument.py"
    spec = importlib.util.spec_from_file_location("frontend_resolve_instrument", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


resolver = load_resolver()


def test_common_chinese_name_alias_resolves_to_yahoo_symbol():
    result = resolver.resolve({"query": "每日互动"})

    assert result["ticker"] == "300766.SZ"
    assert result["displayName"] == "每日互动"
    assert result["assetType"] == "stock"
    assert result["matchKind"] == "known_alias"


def test_ai_candidate_can_fallback_when_metadata_lookup_unavailable():
    with (
        patch.object(resolver, "search_eastmoney_a_share", return_value=[]),
        patch.object(resolver, "search_yahoo", return_value=[]),
        patch.object(resolver, "llm_candidates", return_value=["300766.SZ"]),
        patch.object(resolver, "quote_from_yfinance", return_value=None),
    ):
        result = resolver.resolve({"query": "浙江数据智能公司", "quickThinkLlm": "mock-model"})

    assert result["ticker"] == "300766.SZ"
    assert result["confidence"] == 0.72
    assert result["reason"].startswith("AI suggested")
    assert result["matchKind"] == "ai_suggestion"


def test_direct_symbol_lookup_failure_keeps_symbol_without_more_searches():
    with (
        patch.object(resolver, "fetch_identity_info", side_effect=TimeoutError) as lookup,
        patch.object(resolver, "search_eastmoney_a_share") as eastmoney,
        patch.object(resolver, "search_yahoo") as yahoo,
        patch.object(resolver, "llm_candidates") as ai,
    ):
        result = resolver.resolve({"query": "688503"})
    lookup.assert_called_once_with("688503.SS")
    eastmoney.assert_not_called()
    yahoo.assert_not_called()
    ai.assert_not_called()
    assert result["ticker"] == result["displayName"] == "688503.SS"
    assert result["matchKind"] == "unverified_symbol"


def test_exact_symbol_metadata_keeps_asset_classification():
    with patch.object(
        resolver,
        "fetch_identity_info",
        return_value={"shortName": "Fictional ETF", "quoteType": "ETF", "exchange": "TEST"},
    ):
        result = resolver.resolve({"query": "FICT"})
    assert result["displayName"] == "Fictional ETF"
    assert result["quoteType"] == "ETF" and result["matchKind"] == "exact_symbol"


def test_provider_alternatives_keep_their_match_method():
    candidates = [
        {
            "ticker": code,
            "displayName": name,
            "assetType": "stock",
            "quoteType": "EQUITY",
            "exchange": "TEST",
            "market": "",
            "confidence": 0.9,
            "reason": "search",
            "matchKind": "provider_search",
        }
        for code, name in [("FICT", "Fictional One"), ("OTHER", "Fictional Two")]
    ]
    with patch.object(resolver, "search_eastmoney_a_share", return_value=candidates):
        result = resolver.resolve({"query": "虚构公司"})
    assert result["matchKind"] == result["alternatives"][0]["matchKind"] == "provider_search"
    assert result["alternatives"][0]["ticker"] == "OTHER"
