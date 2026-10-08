"""Read the Portfolio Manager's own labelled rating without inferring a trade."""

from __future__ import annotations

import re
import unicodedata
from typing import Mapping, Any, Tuple

RATINGS_5_TIER: Tuple[str, ...] = ("Buy", "Overweight", "Hold", "Underweight", "Sell")
RATING_REVIEW = "REVIEW"
_RATINGS = {rating.lower(): rating for rating in (*RATINGS_5_TIER, RATING_REVIEW)}
_CHINESE_RATINGS = {
    "买入": "Buy",
    "看多": "Buy",
    "超配": "Overweight",
    "增持": "Overweight",
    "加仓": "Overweight",
    "持有": "Hold",
    "观望": "Hold",
    "中性": "Hold",
    "低配": "Underweight",
    "减持": "Underweight",
    "卖出": "Sell",
    "清仓": "Sell",
    "看空": "Sell",
    "待复核": RATING_REVIEW,
}
# A rating must introduce its own line, not quote a rating in a thesis, table,
# blockquote or scale. Accept the numbered labels written by older models.
_RATING_LINE_RE = re.compile(
    r"^\s*(?:\d+[.)]\s+)?[*_#\s]*(?:(?:final|our)\s+rating|rating|"
    r"(?:最终|建议|组合)?评级|最终(?:交易)?决策|交易决策|决策|建议)"
    r"[*_\s]*[:\-\u2010-\u2015][*_\s]*(.+)$",
    re.IGNORECASE,
)
_VALUE_RE = re.compile(r"^(Buy|Overweight|Hold|Underweight|Sell|REVIEW)\b", re.IGNORECASE)
_ENGLISH_RATING_RE = re.compile(r"\b(Buy|Overweight|Hold|Underweight|Sell|REVIEW)\b", re.IGNORECASE)
_EXPLANATION_RE = re.compile(r"\s+[\-\u2013\u2014]\s+|[:：;；.。]")


def normalize_rating(value: Any) -> str | None:
    """Normalize an already explicit rating, accepting the review sentinel."""
    if not isinstance(value, str):
        return None
    return _RATINGS.get(value.strip().lower())


def extract_rating(text: str) -> str | None:
    """Read the first explicit decision label; a prose rating word is no call."""
    if not isinstance(text, str) or not text:
        return None
    for line in unicodedata.normalize("NFKC", text).splitlines():
        match = _RATING_LINE_RE.match(line)
        if match is None:
            continue
        value = match.group(1).strip()
        # A label listing alternatives is not a call. Translated aliases of
        # the same rating are fine; explanations after a separator are prose.
        clause = _EXPLANATION_RE.split(value, maxsplit=1)[0]
        ratings = {
            normalize_rating(found.group(1)) for found in _ENGLISH_RATING_RE.finditer(clause)
        }
        ratings.update(rating for chinese, rating in _CHINESE_RATINGS.items() if chinese in clause)
        if len(ratings) > 1:
            return None
        english = _VALUE_RE.match(value)
        if english:
            return normalize_rating(english.group(1))
        for chinese, rating in _CHINESE_RATINGS.items():
            if value.startswith(chinese):
                return rating
    return None


def parse_rating(text: str, default: str = RATING_REVIEW) -> str:
    """Return a labelled rating, or REVIEW when the decision cannot be read."""
    return extract_rating(text) or default


def parse_generated_rating(text: str) -> str:
    """Require a consistent own rating in a newly generated plain-text decision.

    Historical validation deliberately retains ``extract_rating``'s first-label
    rule so a later REVIEW cannot conceal a stored directional recommendation.
    New model output must not silently choose between contradictory labels.
    """
    ratings = set()
    fence = None
    for line in unicodedata.normalize("NFKC", text).splitlines():
        delimiter = re.match(r"^ {0,3}(`{3,}|~{3,})(.*)$", line)
        if fence is not None:
            if (
                delimiter
                and delimiter[1][0] == fence[0]
                and len(delimiter[1]) >= fence[1]
                and not delimiter[2].strip()
            ):
                fence = None
            continue
        if delimiter:
            fence = (delimiter[1][0], len(delimiter[1]))
            continue
        match = _RATING_LINE_RE.match(line)
        if line.startswith(("    ", "\t")) or match is None:
            continue
        rating = extract_rating(line)
        if rating is None:
            clause = _EXPLANATION_RE.split(match[1].strip(), maxsplit=1)[0]
            if _ENGLISH_RATING_RE.search(clause) or any(
                label in clause for label in _CHINESE_RATINGS
            ):
                raise ValueError("Portfolio Manager returned an ambiguous rating")
            # A heading such as "最终决策：控制风险" is not a labelled rating.
            continue
        ratings.add(rating)
        if len(ratings) > 1:
            raise ValueError("Portfolio Manager returned conflicting ratings")
    return next(iter(ratings), RATING_REVIEW)


def run_rating(final_state: Mapping[str, Any]) -> str:
    """Prefer the typed Portfolio Manager rating; support older saved states."""
    rating = normalize_rating(final_state.get("final_rating"))
    return rating or parse_rating(final_state.get("final_trade_decision", ""))
