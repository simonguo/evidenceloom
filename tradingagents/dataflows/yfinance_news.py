"""yfinance-based news data fetching functions."""

import contextlib
import json
import re
from datetime import datetime, timezone

import yfinance as yf
from dateutil.relativedelta import relativedelta

from tradingagents.dataflows.config import get_config
from tradingagents.dataflows.date_window import coverage_gap, in_window, to_utc
from tradingagents.dataflows.errors import VendorUnavailableError, UnavailableData
from tradingagents.dataflows.symbol_utils import normalize_symbol
from tradingagents.dataflows.yfinance_common import yf_retry
from tradingagents.evidence import observe_result_coverage, observe_source
from tradingagents.evidence.ledger import public_source_url
from tradingagents.dataflows.evidence_utils import source_attempt

UTC = timezone.utc
_HK_TICKER = re.compile(r"\d{4,5}\.HK")


def _observe_news(articles, *, search_queries=None, discarded=0):
    dates = [a["pub_date"] for a in articles if a.get("pub_date") is not None]
    days = [to_utc(d).date() for d in dates]
    dated = dates and all(d.tzinfo is not None for d in dates) and len(dates) == len(articles)
    normalized = {
        "articles": [
            {
                **{k: a[k] for k in ("title", "summary", "publisher", "link")},
                "publication_time": a["pub_date"].isoformat()
                if a.get("pub_date") is not None
                else None,
            }
            for a in articles
        ]
    }
    transformations = [
        "Publication windows use UTC; offsetless timestamps assume UTC for filtering only",
        "Outside-window items excluded; undated items retained only for a live window",
        "Publication time observed; article content revision vintage unverified",
    ]
    if discarded:
        transformations.append(f"Skipped {discarded} malformed news entries")
    if search_queries is not None:
        normalized["search_queries"] = list(search_queries)
        transformations.append(
            "Yahoo Finance search queries used: " + json.dumps(search_queries, ensure_ascii=False)
        )
    observe_source(
        "yfinance",
        url="https://finance.yahoo.com/",
        normalized_data=normalized,
        observed_window={
            "start": min(days).isoformat(),
            "end": max(days).isoformat(),
        }
        if dates
        else None,
        publication_dates=[d.astimezone(UTC).isoformat().replace("+00:00", "Z") for d in dates]
        if dated
        else None,
        historical_availability="unknown",
        transformations=transformations,
    )


def _string(value, default=""):
    return value.strip() if isinstance(value, str) and value.strip() else default


def _extract_article_data(article) -> dict | None:
    """Extract article data from yfinance news format (handles nested 'content' structure)."""
    if not isinstance(article, dict):
        return None
    if "content" in article:
        content = article["content"]
        if not isinstance(content, dict) or not _string(content.get("title")):
            return None
        title = _string(content.get("title"))
        summary = _string(content.get("summary"))
        provider = content.get("provider")
        publisher = (
            _string(provider.get("displayName"), "Unknown")
            if isinstance(provider, dict)
            else "Unknown"
        )

        link = next(
            (
                _string(value.get("url"))
                for value in (content.get("canonicalUrl"), content.get("clickThroughUrl"))
                if isinstance(value, dict) and _string(value.get("url"))
            ),
            "",
        )

        pub_date_str = content.get("pubDate", "")
        pub_date = None
        if isinstance(pub_date_str, str) and pub_date_str:
            with contextlib.suppress(ValueError, AttributeError):
                pub_date = datetime.fromisoformat(pub_date_str.replace("Z", "+00:00"))

        return {
            "title": title,
            "summary": summary,
            "publisher": publisher,
            "link": link,
            "pub_date": pub_date,
        }
    else:
        if not _string(article.get("title")):
            return None
        # Fallback for flat structure. Parse the epoch publish time so flat
        # articles are date-filterable too (otherwise they bypass the
        # historical window and leak future news, #992/#1007).
        pub_date = None
        ts = article.get("providerPublishTime")
        if type(ts) in (int, float):
            # Epoch seconds are UTC; parse them as UTC-aware so filtering does
            # not shift with the host timezone (#1126).
            with contextlib.suppress(ValueError, OSError, TypeError, OverflowError):
                pub_date = datetime.fromtimestamp(ts, tz=UTC)
        return {
            "title": _string(article.get("title")),
            "summary": _string(article.get("summary")),
            "publisher": _string(article.get("publisher"), "Unknown"),
            "link": _string(article.get("link")),
            "pub_date": pub_date,
        }


def _articles(response):
    if response is None:
        return [], 0
    if not isinstance(response, list):
        source_attempt("yfinance", "unavailable")
        raise VendorUnavailableError("Yahoo news response is not a list of articles")
    parsed = [data for item in response if (data := _extract_article_data(item)) is not None]
    if response and not parsed:
        source_attempt("yfinance", "unavailable")
        raise VendorUnavailableError("Yahoo news contained no valid article entries")
    return parsed, len(response) - len(parsed)


def _format_article(data):
    published = data["pub_date"]
    if published is None:
        publication = "unknown"
    elif published.tzinfo is None:
        publication = (
            published.isoformat() + " (timezone not supplied; UTC assumed for filtering only)"
        )
    else:
        publication = to_utc(published).isoformat().replace("+00:00", "Z")
    text = f"### {data['title']} (source: {data['publisher']})\nPublished: {publication}\n"
    if data["summary"]:
        text += data["summary"] + "\n"
    if data["link"]:
        text += f"Link: {data['link']}\n"
    return text + "\n"


def _feed_note(discarded):
    note = "Feed sample; not a complete news archive."
    if discarded:
        note += f" Skipped {discarded} malformed entries."
    return note + "\n\n"


def _hong_kong_search(canonical, article_limit, usable):
    try:
        quotes = yf_retry(
            lambda: yf.Search(query=canonical, max_results=6, news_count=0, timeout=8).quotes,
            max_retries=1,
        )
        matched = [
            quote
            for quote in (quotes or [])
            if isinstance(quote, dict) and quote.get("symbol") == canonical
        ]
        if len(matched) != 1:
            return [], None
        name = _string(matched[0].get("longname")) or _string(matched[0].get("shortname"))
        if not name:
            return [], None
        results = yf_retry(
            lambda: yf.Search(query=name, news_count=max(10, article_limit), timeout=8).news,
            max_retries=1,
        )
    except VendorUnavailableError:
        return [], None
    if not isinstance(results, list):
        return [], [name]
    selected_by_url = {}
    for item in results:
        # Search is broader than the ticker feed. Yahoo must explicitly associate the
        # article with this exchange listing, even if the name also has a US listing.
        related = item.get("relatedTickers") if isinstance(item, dict) else None
        if not isinstance(related, list) or canonical not in related:
            continue
        article = _extract_article_data(item)
        if article is not None and usable(article):
            selected_by_url.setdefault(article["link"], article)
    ranked = sorted(selected_by_url.values(), key=lambda article: article["pub_date"], reverse=True)
    return ranked[:article_limit], [name]


def _hong_kong_news(canonical, article_limit, start_dt, end_dt):
    """Search the exact listing's verified company name, with the ticker feed as a fallback."""
    now = datetime.now(UTC)

    def usable(data):
        published = data["pub_date"]
        return (
            published is not None
            and published.tzinfo is not None
            and published <= now
            and in_window(published, start_dt, end_dt)
            and public_source_url(data["link"])
        )

    selected, queries = _hong_kong_search(canonical, article_limit, usable)
    if selected:
        return selected, 0, queries
    try:
        news, discarded = _articles(
            yf_retry(lambda: yf.Ticker(canonical).get_news(count=article_limit), max_retries=1)
        )
    except VendorUnavailableError:
        return [], 0, queries
    return [article for article in news if usable(article)][:article_limit], discarded, queries


def get_news_yfinance(
    ticker: str,
    start_date: str,
    end_date: str,
) -> str:
    """
    Retrieve news for a specific stock ticker using yfinance.

    Args:
        ticker: Stock ticker symbol (e.g., "AAPL")
        start_date: Start date in yyyy-mm-dd format
        end_date: End date in yyyy-mm-dd format

    Returns:
        Formatted string containing news articles
    """
    article_limit = get_config()["news_article_limit"]
    # Query Yahoo with the canonical symbol, like every other yfinance path —
    # a raw broker/forex/crypto alias (XAUUSD, BTCUSD) otherwise silently
    # returns no news. Keep the user's ticker in the report header.
    canonical = normalize_symbol(ticker)
    resolved = "" if canonical == ticker else f" (resolved to {canonical})"
    start_dt = datetime.strptime(start_date, "%Y-%m-%d")
    end_dt = datetime.strptime(end_date, "%Y-%m-%d")
    if _HK_TICKER.fullmatch(canonical):
        selected, discarded, queries = _hong_kong_news(canonical, article_limit, start_dt, end_dt)
        if not selected:
            return UnavailableData(
                f"DATA_UNAVAILABLE: Yahoo Finance supplied no dated, ticker-matched company news "
                f"with a public link for {ticker}{resolved} between {start_date} and {end_date}."
            )
        _observe_news(selected, search_queries=queries, discarded=discarded)
        observe_result_coverage(True)
        return (
            f"## {ticker}{resolved} News, from {start_date} to {end_date}:\n\n"
            + _feed_note(discarded)
            + "".join(_format_article(article) for article in selected)
        )
    news, discarded = _articles(
        yf_retry(lambda: yf.Ticker(canonical).get_news(count=article_limit))
    )

    news_str = ""
    filtered_count = 0
    selected = []

    for data in news:
        # Keep only articles within the requested window (look-ahead safe).
        if not in_window(data["pub_date"], start_dt, end_dt):
            continue
        selected.append(data)

        news_str += _format_article(data)
        filtered_count += 1
        if filtered_count >= article_limit:
            break

    _observe_news(selected, discarded=discarded)
    if filtered_count == 0:
        if discarded:
            source_attempt("yfinance", "unavailable")
            return UnavailableData(
                "DATA_UNAVAILABLE: Yahoo news contained malformed entries; no usable in-window articles were supplied."
            )
        gap = coverage_gap(
            (a["pub_date"] for a in news),
            start_date,
            end_date,
            "Yahoo Finance news",
            f"news for {ticker}{resolved}",
        )
        source_attempt("yfinance", "unavailable" if gap else "empty")
        return (
            UnavailableData(gap)
            if gap
            else f"No news found for {ticker}{resolved} between {start_date} and {end_date}"
        )

    return (
        f"## {ticker}{resolved} News, from {start_date} to {end_date}:\n\n"
        + _feed_note(discarded)
        + news_str
    )


def get_global_news_yfinance(
    curr_date: str,
    look_back_days: int | None = None,
    limit: int | None = None,
) -> str:
    """
    Retrieve global/macro economic news using yfinance Search.

    Args:
        curr_date: Current date in yyyy-mm-dd format
        look_back_days: Number of days to look back. ``None`` falls back to
            ``global_news_lookback_days`` from the active config.
        limit: Maximum number of articles to return. ``None`` falls back to
            ``global_news_article_limit`` from the active config.

    Returns:
        Formatted string containing global news articles
    """
    config = get_config()
    if look_back_days is None:
        look_back_days = config["global_news_lookback_days"]
    if limit is None:
        limit = config["global_news_article_limit"]
    search_queries = config["global_news_queries"]

    curr_dt = datetime.strptime(curr_date, "%Y-%m-%d")
    start_dt = curr_dt - relativedelta(days=look_back_days)
    start_date = start_dt.strftime("%Y-%m-%d")

    in_window_news = []
    seen_titles = set()
    attempted_queries = []
    discarded = 0

    for query in search_queries:
        attempted_queries.append(query)
        found = yf_retry(
            lambda q=query: (
                yf.Search(
                    query=q,
                    news_count=limit,
                    enable_fuzzy_query=True,
                ).news
            )
        )

        parsed, invalid = _articles(found)
        discarded += invalid
        for data in parsed:
            # Window first: the limit counts what the run may read, so an
            # out-of-window article must not spend the budget or cut the
            # remaining searches short (#1356). Flat articles are filtered
            # on the same rule, so none can leak future news (#1007).
            if not in_window(data["pub_date"], start_dt, curr_dt):
                continue
            if data["title"] and data["title"] not in seen_titles:
                seen_titles.add(data["title"])
                in_window_news.append(data)

        if len(in_window_news) >= limit:
            break

    selected = in_window_news[:limit]
    _observe_news(selected, search_queries=attempted_queries, discarded=discarded)
    if selected and len(selected) == limit:
        # Searches are alternative ways to collect the requested sample. An
        # empty search does not invalidate a full set of attributable articles.
        now = datetime.now(UTC)
        links = {
            public_source_url(article["link"])
            for article in selected
            if (published := article["pub_date"]) is not None
            and published.tzinfo is not None
            and published <= now
        }
        if len(links - {None}) == limit:
            observe_result_coverage(True)
    news_str = "".join(_format_article(data) for data in selected)

    # Nothing fell inside the window -> say so rather than return an
    # empty-bodied report (#993).
    if not news_str:
        if discarded:
            source_attempt("yfinance", "unavailable")
            return UnavailableData(
                "DATA_UNAVAILABLE: Yahoo news contained malformed entries; no usable in-window articles were supplied."
            )
        # Results merge several fuzzy searches, so their timestamps prove no
        # continuous coverage; judge the window against the present only.
        gap = coverage_gap((), start_date, curr_date, "Yahoo Finance global news", "market news")
        source_attempt("yfinance", "unavailable" if gap else "empty")
        return (
            UnavailableData(gap)
            if gap
            else f"No global news found between {start_date} and {curr_date}"
        )

    return (
        f"## Global Market News, from {start_date} to {curr_date}:\n\n"
        + _feed_note(discarded)
        + news_str
    )
