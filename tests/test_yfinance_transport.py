"""Exercise the installed Yahoo client through an offline HTTP boundary."""

import json
from types import SimpleNamespace
from urllib.parse import urlsplit

import pytest
import yfinance as yf
from curl_cffi import requests
from yfinance.data import SingletonMeta, YfData

from tradingagents.dataflows.errors import VendorUnavailableError
from tradingagents.dataflows.yfinance_common import yf_retry


@pytest.fixture
def yahoo_transport(monkeypatch):
    monkeypatch.setattr(SingletonMeta, "_instances", {})
    monkeypatch.setattr(
        yf.cache, "get_cookie_cache", lambda: SimpleNamespace(lookup=lambda _: None)
    )
    monkeypatch.setitem(yf.config.network.data, "retries", 0)
    calls = []

    def install(cookie_error, chart_error=None):
        def request(session, method, url, **kwargs):
            host = urlsplit(url).hostname
            calls.append(host)
            assert kwargs.get("verify") is not False
            if host == "fc.yahoo.com":
                raise cookie_error
            if host == "guce.yahoo.com":
                return SimpleNamespace(
                    status_code=200, text="<html></html>", content=b"<html></html>", url=url
                )
            assert host == "query2.finance.yahoo.com"
            assert urlsplit(url).path == "/v8/finance/chart/FICTIONAL"
            if chart_error:
                raise chart_error
            payload = {"chart": {"result": [{"timestamp": [1, 2], "fictional": True}]}}
            return SimpleNamespace(
                status_code=200, text=json.dumps(payload), url=url, json=lambda: payload
            )

        monkeypatch.setattr(requests.Session, "request", request)

    return install, calls


@pytest.mark.parametrize(
    "error_type", [requests.exceptions.Timeout, requests.exceptions.ConnectionError]
)
def test_cookie_outage_still_allows_the_chart_endpoint_to_answer(yahoo_transport, error_type):
    install, calls = yahoo_transport
    install(error_type("fictional cookie endpoint outage"))
    with requests.Session() as session:
        data = YfData(session=session)
        response = yf_retry(
            lambda: data.get("https://query2.finance.yahoo.com/v8/finance/chart/FICTIONAL"),
            max_retries=0,
        )
    assert response.json()["chart"]["result"][0]["timestamp"] == [1, 2]
    assert calls.count("query2.finance.yahoo.com") == 1
    assert "fc.yahoo.com" in calls


def test_chart_tls_failure_is_not_replaced_by_usable_data(yahoo_transport):
    install, calls = yahoo_transport
    install(
        requests.exceptions.DNSError("fictional cookie endpoint outage"),
        requests.exceptions.SSLError("fictional chart certificate failure"),
    )
    with requests.Session() as session:
        data = YfData(session=session)
        with pytest.raises(VendorUnavailableError) as error:
            yf_retry(
                lambda: data.get("https://query2.finance.yahoo.com/v8/finance/chart/FICTIONAL"),
                max_retries=0,
            )
    assert isinstance(error.value.__cause__, requests.exceptions.SSLError)
    assert calls.count("query2.finance.yahoo.com") == 1
