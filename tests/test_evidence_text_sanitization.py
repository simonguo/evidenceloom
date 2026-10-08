"""Fast ordinary-field handling must still honor fresh explicit credentials."""

import pytest

from tradingagents.evidence import sanitize_diagnostic
from tradingagents.evidence.ledger import _safe_text


@pytest.mark.parametrize("value", ["Open", "SourceTimestamp", "20261008", "Bearer", "apikey"])
def test_plain_ascii_fields_are_preserved(value):
    assert _safe_text(value) == value


def test_ascii_secrets_are_removed_from_values_and_substrings_before_fast_return(monkeypatch):
    # A bare alphanumeric credential has no recognizable prefix or separator.
    monkeypatch.setenv("EVIDENCE_TEST_API_KEY", "FictionalToken12345")
    assert sanitize_diagnostic("FictionalToken12345") == "[redacted]"
    assert sanitize_diagnostic("prefixFictionalToken12345suffix") == "prefix[redacted]suffix"
    monkeypatch.setenv("EVIDENCE_TEST_API_KEY", "ReplacementToken456")
    assert sanitize_diagnostic("ReplacementToken456") == "[redacted]"
    assert sanitize_diagnostic("FictionalToken12345") == "FictionalToken12345"


@pytest.mark.parametrize(
    "value,expected",
    [
        ("sk-" + "a" * 20, "[redacted]"),
        ("github_pat_" + "a" * 20, "[redacted]"),
        ("Bearer sampleCredential", "Bearer [redacted]"),
        ("api_key=sampleCredential", "api_key=[redacted]"),
        ("/Users/fictional/research.txt", "[local path withheld]"),
        ("C:\\fictional\\research.txt", "[local path withheld]"),
        ("https://user:password@example.com/report?token=example", "https://example.com/report"),
        ("http://localhost/private", "[private URL withheld]"),
        ("字段é\ud800", "字段é?"),
    ],
)
def test_non_alphanumeric_text_keeps_existing_redaction_and_unicode_rules(value, expected):
    assert _safe_text(value) == expected


def test_secret_iterators_are_consumed_even_for_plain_fields():
    consumed = []

    def secrets():
        consumed.append(True)
        yield "Open"

    assert _safe_text("Open", secrets()) == "[redacted]"
    assert consumed == [True]
