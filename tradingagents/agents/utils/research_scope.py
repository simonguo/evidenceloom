"""Describe requested coverage without confusing unselected work with failure."""

from collections.abc import Mapping

REPORTS = {
    "market": ("market_report", "Technical market research"),
    "fundamentals": ("fundamentals_report", "Fundamentals research"),
    "news": ("news_report", "News research"),
    "social": ("sentiment_report", "Sentiment research"),
}


def selected_research(state):
    """Use recorded scope, never infer it from which reports happen to exist."""
    settings = state.get("run_settings")
    if not isinstance(settings, Mapping):
        return None
    selected = settings.get("analysts")
    if (
        not isinstance(selected, list)
        or not selected
        or any(not isinstance(role, str) or role not in REPORTS for role in selected)
    ):
        return None
    return set(selected)


def research_report(state, analyst, label):
    key, _ = REPORTS[analyst]
    report = state.get(key)
    if isinstance(report, str) and report.strip():
        return report
    selected = selected_research(state)
    if selected is not None and analyst not in selected:
        return f"{label} was not requested; this dimension is outside this run's scope."
    return f"{label} was not produced."


def research_scope_context(state):
    assessment = state.get("research_readiness") or {}
    review_context = (
        "The evidence check blocked a trading recommendation. Use this stage to review "
        "the available evidence, competing hypotheses, missing inputs and conditions for "
        "reassessment. Do not recommend trading, allocation, entry or stop prices. "
        "If the output schema requires a rating or action, use Hold as a placeholder "
        "and explain that the evidence is insufficient for a recommendation. "
        if assessment.get("recommendation_allowed") is False
        else ""
    )
    if assessment.get("recommendation_allowed") is True:
        coverage = {
            "selected_sources.news": "dated instrument-specific news",
            "selected_sources.social": "market sentiment sources",
            "supplemental_source_coverage": "supplemental sources or periods",
        }
        gaps = [
            coverage[check["key"]]
            for check in assessment.get("checks", [])
            if check["key"] in coverage and check["status"] != "passed"
        ]
        if gaps:
            review_context = (
                "Recorded coverage is limited for " + ", ".join(gaps) + ". "
                "Ground the rating in verified observations and state material coverage gaps "
                "as limitations. Missing observations cannot establish that no event occurred. "
            )
    selected = selected_research(state)
    if selected is None:
        return (
            review_context
            + "Requested research scope is not recorded reliably. Do not infer comprehensive "
            "coverage or intentional exclusion from absent reports."
        )
    requested = ", ".join(label for role, (_, label) in REPORTS.items() if role in selected)
    excluded = ", ".join(label for role, (_, label) in REPORTS.items() if role not in selected)
    return (
        review_context
        + f"Requested research scope: {requested}. "
        + (f"Outside requested scope: {excluded}. " if excluded else "")
        + "This is run configuration, not source evidence or proof of successful research. "
        "Distinguish unrequested dimensions from requested reports that were not produced. "
        "Do not call unrequested work a retrieval failure or repeatedly list it as missing "
        "evidence. Keep the conclusion within the requested coverage; limited scope does "
        "not establish a company-wide assessment. Mention a coverage limit once only if "
        "it changes the reader's action. Do not attach a market or instrument-identity "
        "citation to a statement about this configuration."
    )
