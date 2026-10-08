"""Fictional SH/SZ prices through real adapters and all saved verification steps."""

from copy import deepcopy
import json
from pathlib import Path
from unittest.mock import patch

import pandas as pd
import pytest

from tradingagents.dataflows import eastmoney
from tradingagents.dataflows import market_data_validator as verifier
from tradingagents.evidence import EvidenceLedger, analyst_evidence
from tradingagents.research.market_inputs import validate_market_observations
from tradingagents.research.readiness import assess_readiness, make_policy, validate_readiness

START = "2026-01-09T09:00:00.000000Z"
OBSERVED = "2026-01-09T09:30:00.000000Z"
FETCHED = "2026-01-09T10:00:00.000000Z"
SYMBOL = "000000.SZ"  # Fictional instrument and daily observations, including weekends.
FIXTURE = Path(__file__).parent / "fixtures/research_readiness_daily_v2.json"


def daily_bundle(
    tmp_path,
    provider="tencent",
    *,
    last="2026-01-08",
    observed=OBSERVED,
    adjusted=True,
    change=None,
    identity=True,
):
    rows = [
        [
            day.strftime("%Y-%m-%d"),
            str(100 + i / 10),
            str(100 + i / 10),
            str(102 + i / 10),
            str(98 + i / 10),
            "10000",
        ]
        for i, day in enumerate(pd.date_range(end=last, periods=220))
    ]
    if change:
        change(rows)
    payload = {"data": {"sz000000": {"qfqday" if adjusted else "day": rows}}}
    fallback = {"data": {"klines": [",".join(row + ["0"] * 5) for row in rows]}}
    if identity:
        fallback["data"].update(code="000000", market=0)
    policy = make_policy(
        selected_analysts=("market",),
        analysis_date="2026-01-09",
        research_started_at=START,
        research_calendar_date="2026-01-09",
        host_utc_offset="+00:00",
        max_tool_rounds=20,
    )
    with patch("tradingagents.evidence.ledger._utc_now", return_value=FETCHED):
        ledger = EvidenceLedger(
            SYMBOL,
            "2026-01-09",
            {
                "analysts": ["market"],
                "max_tool_rounds": 20,
                "research_readiness_policy_sha256": policy["policy_sha256"],
            },
            tmp_path,
        )
        with (
            ledger.bind(),
            analyst_evidence("market"),
            patch.object(
                eastmoney,
                "_fetch_json_with_curl",
                return_value=payload,
                side_effect=RuntimeError("Fictional Tencent outage")
                if provider == "eastmoney"
                else None,
            ),
            patch.object(eastmoney, "_fetch_json", return_value=fallback),
        ):
            text = ledger.capture(
                "get_verified_market_snapshot",
                {"symbol": SYMBOL, "curr_date": "2026-01-09"},
                lambda: verifier.build_verified_market_snapshot(
                    SYMBOL, "2026-01-09", observed_at=observed
                ),
            )
    evidence = ledger.bundle()
    return {"evidence": evidence, "assessment": assess_readiness(evidence, policy)}, text


def quality_record(evidence):
    record = evidence["records"][0]
    for source in record["sources"]:
        if not source["data_sha256"]:
            continue
        value = json.loads(evidence["artifacts"][source["data_sha256"]]["payload"])
        if value.get("kind") == "market_verification_quality":
            return value, record
    raise AssertionError("Expected actual computed quality")


@pytest.mark.parametrize(
    "provider,adjusted", [("tencent", True), ("tencent", False), ("eastmoney", True)]
)
def test_real_adapters_preserve_daily_contract_and_compute_indicators(tmp_path, provider, adjusted):
    case, text = daily_bundle(tmp_path, provider, adjusted=adjusted)
    quality, record = quality_record(case["evidence"])
    assert quality["schema_version"] == 2
    assert quality["timezone_origin"] == "adapter_contract"
    assert quality["completion_status"] == "elapsed_adapter_daily_rows"
    assert quality["price_basis"]["value"] == (
        "forward_adjusted_ohlcv" if adjusted else "unadjusted_ohlcv"
    )
    assert quality["rows"]["usable_complete"] == 220
    assert all(item["status"] == "available" for item in quality["indicator_assessments"].values())
    assert "not a provider-returned timezone" in text
    assert quality["revision_status"] == quality["calendar_coverage_status"] == "unknown"
    assert case["assessment"]["recommendation_allowed"] is (provider == "tencent")
    # Existing fallback-attempt review remains independent of usable indicators.
    validate_market_observations(quality, record, case["evidence"])
    validate_readiness(case["assessment"], case["evidence"])


@pytest.mark.parametrize(
    "options,reason",
    [
        ({"last": "2026-01-01"}, "stale_or_unknown_session_coverage"),
        ({"change": lambda rows: rows[0].__setitem__(2, "bad")}, "invalid_ohlcv"),
        ({"change": lambda rows: rows[0].__setitem__(5, "-1")}, "invalid_ohlcv"),
        ({"provider": "eastmoney", "identity": False}, "unknown_bar_completion"),
    ],
)
def test_contract_does_not_override_missing_identity_or_bad_inputs(tmp_path, options, reason):
    case, _ = daily_bundle(tmp_path, **options)
    quality, _ = quality_record(case["evidence"])
    assert not case["assessment"]["recommendation_allowed"]
    assert reason in {
        reason for check in case["assessment"]["checks"] for reason in check["reason_codes"]
    }
    if reason == "invalid_ohlcv":
        assert quality["rows"]["received"] == 220
        assert quality["rows"]["invalid"] == 1
        assert all(
            item["status"] == "unavailable_input"
            for item in quality["indicator_assessments"].values()
        )
    validate_readiness(case["assessment"], case["evidence"])


@pytest.mark.parametrize(
    "observed,latest", [(OBSERVED, "2026-01-08"), ("2026-01-08T23:30:00.000000Z", "2026-01-07")]
)
def test_daily_labels_must_have_elapsed_in_both_local_and_utc_dates(tmp_path, observed, latest):
    case, _ = daily_bundle(tmp_path, last="2026-01-09", observed=observed)
    quality, record = quality_record(case["evidence"])
    assert quality["rows"]["latest_usable_date"] == latest
    assert quality["completion_status"] == "provisional"
    assert quality["rows"]["provisional"] == (1 if observed == OBSERVED else 2)
    validate_market_observations(quality, record, case["evidence"])


@pytest.mark.parametrize(
    "date", ["not-a-date", "2026-01-08T09:00:00", "2026-01-08T00:00:00+08:00", "2026-02-30"]
)
def test_daily_adapter_rejects_labels_it_cannot_interpret(date):
    payload = {"data": {"sz000000": {"qfqday": [[date, "100", "100", "102", "98", "1000"]]}}}
    with (
        patch.object(eastmoney, "_fetch_json_with_curl", return_value=payload),
        pytest.raises(ValueError),
    ):
        eastmoney._fetch_tencent_kline("000000", "0.000000", "2026-01-01", "2026-01-09")


def test_shared_v2_receipts_replay_without_changing_v1_contracts():
    for case in json.loads(FIXTURE.read_text()).values():
        assert validate_readiness(case["assessment"], case["evidence"]) == case["assessment"]


@pytest.mark.parametrize(
    "change",
    [
        "url",
        "symbol",
        "provider",
        "contract",
        "origin",
        "zone",
        "offset",
        "intraday",
        "basis",
        "v1",
    ],
)
def test_saved_contract_is_bound_to_provider_instrument_and_original_dates(change):
    case = json.loads(FIXTURE.read_text())["tencent"]
    evidence = deepcopy(case["evidence"])
    quality, record = quality_record(evidence)
    for source in record["sources"]:
        if source["provider"] != "tencent":
            continue
        if change == "url":
            source["url"] = "https://example.com/unrelated"
        artifact = evidence["artifacts"][source["data_sha256"]]
        table = json.loads(artifact["payload"])
        if "DailySessionContract" not in table.get("columns", []):
            continue
        fields = {
            "contract": ("DailySessionContract", "unknown"),
            "origin": ("TimezoneOrigin", "provider_metadata"),
            "zone": ("SourceTimezone", "UTC"),
            "offset": ("SourceUTCOffset", "+08:00"),
            "intraday": ("SourceTimestamp", "2026-01-08T09:00:00"),
            "basis": ("PriceBasis", "unknown"),
        }
        if change in fields:
            field, value = fields[change]
            table["rows"][0][table["columns"].index(field)] = value
        artifact["payload"] = json.dumps(table)
    if change == "symbol":
        quality["symbol"] = "SPY"
    elif change == "provider":
        quality["provider"] = "eastmoney"
    elif change == "v1":
        quality["schema_version"] = 1
    with pytest.raises(ValueError):
        validate_market_observations(quality, record, evidence)
