"""Small, bounded Yahoo identity lookup; no quote history or financial profile."""

import json
from urllib.parse import urlencode
from urllib.request import Request, urlopen

IDENTITY_URL = "https://query1.finance.yahoo.com/v1/finance/search"
IDENTITY_TIMEOUT = 5
MAX_IDENTITY_BYTES = 256 * 1024


def fetch_identity_info(ticker: str) -> dict:
    query = urlencode({"q": ticker, "quotesCount": 6, "newsCount": 0, "enableFuzzyQuery": "false"})
    request = Request(f"{IDENTITY_URL}?{query}", headers={"User-Agent": "EvidenceLoom/0.1"})
    with urlopen(request, timeout=IDENTITY_TIMEOUT) as response:
        payload = response.read(MAX_IDENTITY_BYTES + 1)
    if len(payload) > MAX_IDENTITY_BYTES:
        raise ValueError("Identity response exceeds size limit")
    data = json.loads(payload)
    if not isinstance(data, dict) or not isinstance(data.get("quotes"), list):
        raise ValueError("Identity response has no quote list")
    matches = [
        row
        for row in data["quotes"]
        if isinstance(row, dict)
        and isinstance(row.get("symbol"), str)
        and row["symbol"].strip().upper() == ticker
    ]
    if len(matches) != 1:
        raise ValueError("Identity response has no unique exact symbol match")
    row = matches[0]
    return {
        target: row[source]
        for source, target in (
            ("longname", "longName"),
            ("shortname", "shortName"),
            ("sector", "sector"),
            ("industry", "industry"),
            ("exchange", "exchange"),
            ("quoteType", "quoteType"),
        )
        if isinstance(row.get(source), str)
    }
