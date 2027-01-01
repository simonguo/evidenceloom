"""Pydantic schemas used by agents that produce structured output.

The framework's primary artifact is still prose: each agent's natural-language
reasoning is what users read in the saved markdown reports and what the
downstream agents read as context.  Structured output is layered onto the
three decision-making agents (Research Manager, Trader, Portfolio Manager)
so that:

- Their outputs follow consistent section headers across runs and providers
- Each provider's native structured-output mode is used (json_schema for
  OpenAI/xAI, response_schema for Gemini, tool-use for Anthropic)
- Schema field descriptions become the model's output instructions, freeing
  the prompt body to focus on context and the rating-scale guidance
- A render helper turns the parsed Pydantic instance back into the same
  markdown shape the rest of the system already consumes, so display,
  memory log, and saved reports keep working unchanged
"""

from __future__ import annotations

import math
from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


def _coerce_optional_float(value):
    """Discard an unreadable optional price without discarding the decision."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, str):
        value = value.strip()
        if "%" in value:
            return None
        value = value.replace(",", "").lstrip("$€£¥").strip()
    try:
        number = float(value)
        return number if math.isfinite(number) else None
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------------------
# Shared rating types
# ---------------------------------------------------------------------------


class PortfolioRating(str, Enum):
    """5-tier rating used by the Research Manager and Portfolio Manager."""

    BUY = "Buy"
    OVERWEIGHT = "Overweight"
    HOLD = "Hold"
    UNDERWEIGHT = "Underweight"
    SELL = "Sell"


class TraderAction(str, Enum):
    """3-tier transaction direction used by the Trader.

    The Trader's job is to translate the Research Manager's investment plan
    into a concrete transaction proposal: should the desk execute a Buy, a
    Sell, or sit on Hold this round.  Position sizing and the nuanced
    Overweight / Underweight calls happen later at the Portfolio Manager.
    """

    BUY = "Buy"
    HOLD = "Hold"
    SELL = "Sell"


# ---------------------------------------------------------------------------
# Research Manager
# ---------------------------------------------------------------------------


class ResearchPlan(BaseModel):
    """Structured investment plan produced by the Research Manager.

    Hand-off to the Trader: the recommendation pins the directional view,
    the rationale captures which side of the bull/bear debate carried the
    argument, and the strategic actions translate that into concrete
    instructions the trader can execute against.
    """

    recommendation: PortfolioRating = Field(
        description=(
            "The investment recommendation. Exactly one of Buy / Overweight / "
            "Hold / Underweight / Sell. Conflicting arguments alone are not a reason "
            "to Hold: choose the stronger supported side. "
            "Choose Hold when the evidence remains balanced or too thin to support a call."
        ),
    )
    rationale: str = Field(
        description=(
            "Two or three short sentences: the decisive supported reason and the "
            "strongest counterargument or material gap. Select one driving fact and "
            "one counterfact, with each fact's own relevant supplied citation. Keep dates "
            "and units, but do not copy every figure, retell the debate or repeat the rating. "
            "Aim for at most 180 Chinese characters or 100 English words, excluding citations."
        ),
    )
    strategic_actions: str = Field(
        description=(
            "At most two conditional next steps, including evidence that would change "
            "the view. Qualitative directions only: caller holdings, cash, risk budget "
            "and standard allocation are unknown. Do not invent allocation percentages, "
            "multipliers, trade sizes, price targets or stops. Aim for at most 120 Chinese "
            "characters or 80 English words, excluding citations."
        ),
    )


def render_research_plan(plan: ResearchPlan) -> str:
    """Render a ResearchPlan to markdown for storage and the trader's prompt context."""
    return "\n".join(
        [
            f"**Recommendation**: {plan.recommendation.value}",
            "",
            f"**Rationale**: {plan.rationale}",
            "",
            f"**Strategic Actions**: {plan.strategic_actions}",
        ]
    )


# ---------------------------------------------------------------------------
# Trader
# ---------------------------------------------------------------------------


class TraderProposal(BaseModel):
    """Structured transaction proposal produced by the Trader.

    The trader reads the Research Manager's investment plan and the analyst
    reports, then turns them into a concrete transaction: what action to
    take, the reasoning that justifies it, and the practical levels for
    entry, stop-loss, and sizing.
    """

    action: TraderAction = Field(
        description=(
            "The action supported now, exactly Buy / Hold / Sell. Choose Hold when a "
            "material prerequisite in the plan is still unconfirmed; do not issue a "
            "Buy/Sell conditional on a future confirmation as if it were actionable now."
        ),
    )
    reasoning: str = Field(
        description=(
            "The case for this action, anchored in the analysts' reports and "
            "the research plan. Two to four sentences."
        ),
    )
    entry_price: Optional[float] = Field(
        default=None,
        description=(
            "Optional entry target as an absolute price in the quote currency, never a "
            "percentage or range. Omit when unsupported, based on a provisional observation, "
            "or when a material trade prerequisite is unconfirmed."
        ),
    )
    stop_loss: Optional[float] = Field(
        default=None,
        description=(
            "Optional stop-loss as an absolute price in the quote currency. Require a "
            "supported dated basis and execution rationale; an indicator is not automatically "
            "a stop. Omit when unsupported or a material trade prerequisite is unconfirmed."
        ),
    )
    position_sizing: Optional[str] = Field(
        default=None,
        description=(
            "Optional sizing guidance supported by explicitly supplied caller portfolio "
            "and risk constraints. Omit when those constraints are missing. An assumed "
            "standard allocation in an upstream research plan is not a caller constraint."
        ),
    )

    @field_validator("entry_price", "stop_loss", mode="before")
    @classmethod
    def optional_prices(cls, value):
        return _coerce_optional_float(value)


def render_trader_proposal(proposal: TraderProposal) -> str:
    """Render a TraderProposal to markdown.

    The trailing ``FINAL TRANSACTION PROPOSAL: **BUY/HOLD/SELL**`` line is
    preserved for backward compatibility with the analyst stop-signal text
    and any external code that greps for it.
    """
    parts = [
        f"**Action**: {proposal.action.value}",
        "",
        f"**Reasoning**: {proposal.reasoning}",
    ]
    if proposal.entry_price is not None:
        parts.extend(["", f"**Entry Price**: {proposal.entry_price}"])
    if proposal.stop_loss is not None:
        parts.extend(["", f"**Stop Loss**: {proposal.stop_loss}"])
    if proposal.position_sizing:
        parts.extend(["", f"**Position Sizing**: {proposal.position_sizing}"])
    parts.extend(
        [
            "",
            f"FINAL TRANSACTION PROPOSAL: **{proposal.action.value.upper()}**",
        ]
    )
    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Portfolio Manager
# ---------------------------------------------------------------------------


class PortfolioDecision(BaseModel):
    """Structured output produced by the Portfolio Manager.

    The model fills every field as part of its primary LLM call; no separate
    extraction pass is required. Field descriptions double as the model's
    output instructions, so the prompt body only needs to convey context and
    the rating-scale guidance.
    """

    rating: PortfolioRating = Field(
        description=(
            "The final position rating. Exactly one of Buy / Overweight / Hold / "
            "Underweight / Sell, picked based on the analysts' debate."
        ),
    )
    executive_summary: str = Field(
        description=(
            "The recommended action and the decisive reason, in one or two short sentences. "
            "Distinguish what an existing holder and a new investor should consider when "
            "their actions differ. At most 40 English words or 60 Chinese characters, excluding "
            "citations. No Rating/Recommendation/Action labels; the rating has its own field. "
            "Do not assume holdings, cash or risk tolerance."
        ),
    )
    key_reasons: list[str] = Field(
        default_factory=list,
        description=(
            "Two concise, non-repeating reasons that drive this decision; add a third only "
            "if essential. One sentence per item, at most 20 English words or 35 Chinese "
            "characters excluding citations. Connect an observation to its implication; preserve "
            "supplied [E:ev-UUIDhex] citations. Separate observed facts from inference. "
            "Keep metric meanings and qualifiers intact: margin compression is not absence "
            "of profit, and capacity does not establish accepted delivery."
        ),
    )
    main_risks: list[str] = Field(
        default_factory=list,
        description=(
            "One or two specific risks most likely to invalidate this decision, including "
            "material gaps or disagreements in the supplied evidence. Explain the impact "
            "on the recommendation, rather than listing generic investment disclaimers. "
            "One sentence per item, at most 20 English words or 35 Chinese characters "
            "excluding citations."
        ),
    )
    next_steps: list[str] = Field(
        default_factory=list,
        description=(
            "One or two concrete next actions supported by the supplied research: what to "
            "verify, wait for, or consider doing now. Do not repeat the summary or future "
            "rating-review conditions. If holdings are unknown, distinguish an existing "
            "holder from a prospective investor only when their actions differ; never assume "
            "holdings, cash or risk tolerance. Do not invent prices, position sizes, deadlines "
            "or automatic orders. One short sentence per item, at most 25 English words or "
            "40 Chinese characters excluding citations. Preserve supplied source citations. "
            "Leave empty when no distinct action is supported."
        ),
    )
    review_conditions: list[str] = Field(
        default_factory=list,
        description=(
            "One or two observable developments that would warrant reconsidering the rating, "
            "and the direction of that reconsideration. Use numeric thresholds only when "
            "supported by the supplied research; otherwise name the information to verify. "
            "These are conditions for review, not automatic orders or guaranteed outcomes. "
            "One sentence per item, at most 25 English words or 40 Chinese characters "
            "excluding citations."
        ),
    )
    investment_thesis: str = Field(
        description=(
            "Default to an empty string. Include additional reasoning only for a material "
            "contradiction that cannot be explained in the brief. At most 40 English words or "
            "60 Chinese characters excluding citations. Do not repeat the summary, reasons "
            "or debate transcript. Preserve citations and distinguish evidence from inference."
        ),
    )
    price_target: Optional[float] = Field(
        default=None,
        description=(
            "Optional target price in the instrument's quote currency, only when the supplied "
            "research supports its valuation basis. Omit unsupported targets."
        ),
    )
    time_horizon: Optional[str] = Field(
        default=None,
        description="Optional holding period only when supported by the supplied research; otherwise null.",
    )

    @field_validator("price_target", mode="before")
    @classmethod
    def optional_target(cls, value):
        return _coerce_optional_float(value)

    @field_validator("executive_summary")
    @classmethod
    def require_decision_summary(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("A portfolio decision requires a nonempty summary")
        return value


def render_pm_decision(decision: PortfolioDecision, output_language: str = "English") -> str:
    """Render a PortfolioDecision back to the markdown shape the rest of the system expects.

    The canonical English Rating line remains readable by downstream parsers.
    Brief sections precede any additional thesis, and absent fields in older
    structured responses do not acquire invented reasons or risks.
    """
    chinese = output_language.strip().casefold() in {
        "zh",
        "zh-cn",
        "zh-hans",
        "chinese",
        "simplified chinese",
        "中文",
        "简体中文",
    }
    labels = (
        [
            "决策摘要",
            "关键依据",
            "主要风险",
            "下一步",
            "改变判断的条件",
            "补充分析",
            "目标价",
            "适用周期",
        ]
        if chinese
        else [
            "Executive Summary",
            "Key Reasons",
            "Main Risks",
            "Next Steps",
            "Review Conditions",
            "Investment Thesis",
            "Price Target",
            "Time Horizon",
        ]
    )
    parts = [
        f"**Rating**: {decision.rating.value}",
        "",
        f"**{labels[0]}**: {decision.executive_summary}",
    ]
    for label, points in zip(
        labels[1:5],
        [
            decision.key_reasons,
            decision.main_risks,
            decision.next_steps,
            decision.review_conditions,
        ],
    ):
        content = [point.strip() for point in points if point.strip()]
        if content:
            parts.extend(["", f"## {label}", "", *[f"- {point}" for point in content]])
    if decision.investment_thesis.strip():
        parts.extend(["", f"**{labels[5]}**: {decision.investment_thesis}"])
    if decision.price_target is not None:
        parts.extend(["", f"**{labels[6]}**: {decision.price_target}"])
    if decision.time_horizon:
        parts.extend(["", f"**{labels[7]}**: {decision.time_horizon}"])
    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Sentiment Analyst
# ---------------------------------------------------------------------------


class SentimentBand(str, Enum):
    """Discrete sentiment direction produced by the Sentiment Analyst.

    Six tiers keep the signal granular enough to be actionable while remaining
    small enough for every provider to map reliably from its JSON output.
    """

    BULLISH = "Bullish"
    MILDLY_BULLISH = "Mildly Bullish"
    NEUTRAL = "Neutral"
    MIXED = "Mixed"
    MILDLY_BEARISH = "Mildly Bearish"
    BEARISH = "Bearish"


class SentimentReport(BaseModel):
    """Structured sentiment report produced by the Sentiment Analyst.

    Replaces the previous free-form prose output so downstream consumers
    (dashboards, audit logs, PDF renderers, other agents) can read
    ``overall_band`` and ``overall_score`` without maintaining fragile regex
    fallbacks that drift with every model release. ``narrative`` preserves the
    concise source-backed assessment; ``render_sentiment_report`` prepends a
    deterministic header so the saved report stays human-readable.
    """

    overall_band: SentimentBand = Field(
        description=(
            "Overall sentiment direction. Exactly one of: "
            "Bullish / Mildly Bullish / Neutral / Mixed / Mildly Bearish / Bearish. "
            "Use Mixed when sources point in clearly different directions. "
            "Use Neutral only when all sources are genuinely silent or non-committal."
        ),
    )
    overall_score: float = Field(
        ge=0.0,
        le=10.0,
        description=(
            "Numeric sentiment intensity on a 0–10 scale. "
            "0 = maximally bearish, 5 = neutral, 10 = maximally bullish. "
            "Guideline for consistency with overall_band: "
            "Bullish ~6.5–10, Mildly Bullish ~5.5–6.4, Neutral/Mixed ~4.5–5.5, "
            "Mildly Bearish ~3.5–4.4, Bearish ~0–3.4. "
            "Only the 0–10 bounds are enforced."
        ),
    )
    confidence: Literal["low", "medium", "high"] = Field(
        description=(
            "Confidence in the assessment based on data quality and sample size. "
            "Use 'low' when one or more sources returned a placeholder or fewer "
            "than 5 data points; 'medium' when data is present but sparse; "
            "'high' when all three sources returned substantive data."
        ),
    )
    narrative: str = Field(
        description=(
            "Concise research brief: assessment, up to three decisive cited facts, "
            "material limitations or cross-source conflicts, and evidence that would "
            "change the assessment. Preserve supplied citation IDs, dates and sample "
            "sizes. Aim for at most 600 Chinese characters or 350 English words "
            "excluding citation IDs; do not hide material uncertainty to meet this "
            "target. No duplicate summary table, repeated header fields or trading rating."
        ),
    )


def render_sentiment_report(report: SentimentReport) -> str:
    """Render a SentimentReport to the markdown shape the rest of the system expects.

    The structured header (band + score + confidence) is prepended to the
    narrative so the saved report is both human-readable and machine-parseable
    without regex.
    """
    return "\n".join(
        [
            f"**Overall Sentiment:** **{report.overall_band.value}** "
            f"(Score: {report.overall_score:.1f}/10)",
            f"**Confidence:** {report.confidence.capitalize()}",
            "",
            report.narrative,
        ]
    )
