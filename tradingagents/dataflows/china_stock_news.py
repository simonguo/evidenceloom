"""Dated, attributable news for mainland-listed stocks."""

import os
import re
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import requests

from tradingagents.evidence import observe_result_coverage, observe_source
from tradingagents.evidence.ledger import public_source_url

from .china_sentiment import (
    _fetch_akshare_stock_news,
    _fetch_eastmoney_articles,
    normalize_a_share_code,
)
from .config import get_config
from .errors import UnavailableData, VendorNotConfiguredError, VendorUnavailableError

_SHANGHAI = ZoneInfo("Asia/Shanghai")
_SEARCH_URL = "https://api.deepseek.com/v1/tools/search"


def _text(value, limit):
    return " ".join(value.split())[:limit] if isinstance(value, str) else ""


def _article_date(value, assumed_timezone=None):
    if not isinstance(value, str) or len(value.strip()) <= 10:
        return None
    try:
        published = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if published.tzinfo is None and assumed_timezone is not None:
        published = published.replace(tzinfo=assumed_timezone)
    return published if published.tzinfo is not None else None


def _publish_news(ticker, start, end, provider, rows, date_timezone=None):
    articles = {}
    now = datetime.now(timezone.utc)
    for row in rows:
        published = _article_date(row.get("date"), date_timezone)
        title = _text(row.get("title"), 240)
        url = public_source_url(row.get("url"))
        if not (published and title and url and published <= now):
            continue
        day = published.astimezone(_SHANGHAI).date()
        if not start <= day <= end:
            continue
        articles.setdefault(
            url,
            (
                published,
                {
                    "title": title,
                    "publisher": _text(row.get("source"), 120) or urlsplit(url).hostname,
                    "snippet": _text(row.get("content"), 480),
                    "url": url,
                },
            ),
        )
    selected = sorted(articles.values(), key=lambda item: item[0], reverse=True)
    if not selected:
        return UnavailableData(
            f"DATA_UNAVAILABLE: {provider} returned no dated company articles with public URLs "
            f"for {ticker} between {start} and {end}. Coverage of this window is unknown."
        )
    lines = [
        f"## {ticker} company news ({start} to {end})",
        "",
        "Selected articles, not a complete archive.",
    ]
    for published, article in selected[: get_config()["news_article_limit"]]:
        timestamp = published.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
        observe_source(
            provider,
            url=article["url"],
            normalized_data={"articles": [{**article, "publication_time": timestamp}]},
            publication_dates=[timestamp],
            transformations=(
                "Publication dates filtered in Asia/Shanghai; article content revision vintage unverified",
            ),
        )
        lines += [
            "",
            f"### {article['title']}",
            f"Published: {timestamp} · {article['publisher']}",
            article["snippet"],
            f"Link: {article['url']}",
        ]
    observe_result_coverage(True)
    return "\n".join(lines)


def get_news_eastmoney(ticker, start_date, end_date):
    code = normalize_a_share_code(ticker)
    limit = get_config()["news_article_limit"]
    start, end = date.fromisoformat(start_date), date.fromisoformat(end_date)
    rows = _fetch_akshare_stock_news(code, start_date, end_date, limit, include_recent=False)
    result = _publish_news(ticker, start, end, "eastmoney", rows, _SHANGHAI)
    if not isinstance(result, UnavailableData):
        return result
    rows = _fetch_eastmoney_articles([code], start_date, end_date, limit)
    return _publish_news(ticker, start, end, "eastmoney", rows, _SHANGHAI)


def get_news_deepseek(ticker, start_date, end_date):
    config = get_config()
    base = urlsplit(config.get("backend_url") or "https://api.deepseek.com")
    key = os.environ.get("DEEPSEEK_API_KEY")
    if not (
        config.get("llm_provider") == "deepseek"
        and base.scheme == "https"
        and base.netloc in {"api.deepseek.com", "api.deepseek.com:443"}
        and key
    ):
        raise VendorNotConfiguredError("Official DeepSeek Search is not configured")
    code = normalize_a_share_code(ticker)
    start, end = date.fromisoformat(start_date), date.fromisoformat(end_date)
    search_from, search_until = start - timedelta(days=1), end + timedelta(days=1)
    try:
        response = requests.post(
            _SEARCH_URL,
            headers={"Authorization": f"Bearer {key}"},
            json={
                "query": f'"{code}" 个股 新闻 公告 lang:zh after:{search_from} before:{search_until}',
                "count": min(50, max(10, config["news_article_limit"] * 2)),
                "need_content": False,
            },
            timeout=(5, 20),
            allow_redirects=False,
        )
        if response.status_code != 200:
            raise VendorUnavailableError("DeepSeek Search did not return results")
        payload = response.json()
    except (requests.RequestException, ValueError):
        raise VendorUnavailableError("DeepSeek Search is unavailable") from None
    results = payload.get("results") if isinstance(payload, dict) else None
    if not isinstance(results, list):
        raise VendorUnavailableError("DeepSeek Search returned an invalid result list")
    code_match = re.compile(rf"(?<![0-9]){code}(?![0-9])")
    rows = [
        {
            "title": item.get("title"),
            "date": item.get("date"),
            "url": item.get("url"),
            "source": item.get("site_name"),
            "content": item.get("snippet"),
        }
        for item in results
        if isinstance(item, dict)
        and code_match.search(f"{_text(item.get('title'), 240)} {_text(item.get('snippet'), 480)}")
    ]
    return _publish_news(ticker, start, end, "deepseek", rows)
