"""Use actual dated observations for chart-based price checks."""

from __future__ import annotations

import pandas as pd
import pytest

from frontend.server import load_ohlcv_chart


@pytest.mark.unit
def test_chart_excludes_incomplete_prices_and_does_not_fill_gaps(monkeypatch):
    def fake_prices(symbol, curr_date, *, fill_gaps):
        assert (symbol, curr_date, fill_gaps) == ("FICTION", "2025-02-14", False)
        return pd.DataFrame(
            {
                "Date": pd.to_datetime(["2025-02-12", "2025-02-13", "2025-02-14"]),
                "Open": [42, 43, None],
                "Close": [42, None, 48],
                "High": [43, 44, 49],
                "Low": [41, 40, 46],
                "Volume": [None, 200, 300],
            }
        )

    monkeypatch.setattr(load_ohlcv_chart, "load_ohlcv", fake_prices)
    assert load_ohlcv_chart.load_chart(" FICTION ", "2025-02-14") == [
        {"time": "2025-02-12", "open": 42, "close": 42, "high": 43, "low": 41, "volume": 0}
    ]
