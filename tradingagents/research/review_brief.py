"""Reader-facing explanations for a withheld recommendation; no model calls."""

from __future__ import annotations

import re
from tradingagents.research.market_inputs import validate_market_observations
from tradingagents.research.readiness import parse_json

# Technical codes remain in the saved assessment, not in the decision brief.
REASON_LABELS = {
    "historical_availability_unknown": (
        "无法确认资料在研究日期当时已公开",
        "availability at the research date is unconfirmed",
    ),
    "future_analysis_date": ("研究日期晚于本次运行日期", "the research date is in the future"),
    "market_not_selected": ("未包含必要的市场分析", "required market analysis was not selected"),
    "missing_required_verification": ("缺少经过核对的行情", "checked market data is missing"),
    "provider_unavailable": (
        "部分数据请求未能取得资料",
        "some data requests returned no usable source",
    ),
    "empty_observations": ("未获取到有效数据", "no usable observations were returned"),
    "partial_observations": ("取得的资料不完整", "retrieved data is incomplete"),
    "unknown_source_provenance": (
        "部分资料的原始来源未能核对",
        "some original sources could not be checked",
    ),
    "verification_quality_unknown": (
        "尚未完成行情与指标核对",
        "market data and indicator checks are incomplete",
    ),
    "invalid_ohlcv": ("行情存在无效数值", "market data contains invalid values"),
    "conflicting_daily_rows": ("同一天的行情存在冲突", "daily market observations conflict"),
    "provisional_daily_rows": ("日线尚未确认收盘", "daily bars are not confirmed complete"),
    "unknown_bar_completion": ("无法确认日线是否完整", "daily bar completeness is unknown"),
    "insufficient_indicator_history": (
        "历史行情不足以计算所需指标",
        "price history is too short for the required indicators",
    ),
    "unsupported_indicator": ("所需指标暂不支持", "a required indicator is unsupported"),
    "indicator_calculation_failed": (
        "所需指标计算未完成",
        "a required indicator could not be calculated",
    ),
    "missing_selected_source": (
        "未获取到该项研究资料",
        "selected research inputs were not obtained",
    ),
    "unknown_price_basis": (
        "价格和复权口径尚不明确",
        "price and adjustment conventions are unclear",
    ),
    "unknown_price_vintage": (
        "无法确认价格记录所属的数据版本",
        "the price data vintage is unknown",
    ),
    "unknown_exchange_calendar": ("交易日历尚未核对", "the exchange calendar has not been checked"),
    "stale_or_unknown_session_coverage": (
        "行情未覆盖足够近的完整交易日",
        "recent complete trading sessions are not covered",
    ),
    "price_basis_conflict": ("不同来源的价格口径不一致", "price conventions differ across sources"),
    "source_withheld": (
        "部分资料未能纳入本次研究",
        "some data was withheld from this research",
    ),
}
CHECK_LABELS = {
    "temporal_availability": ("研究日期", "Research date"),
    "market_verification": ("行情", "Market data"),
    "indicator_warmup": ("技术指标", "Indicators"),
    "selected_sources.market": ("市场资料", "Market sources"),
    "selected_sources.social": ("市场情绪", "Sentiment sources"),
    "selected_sources.news": ("新闻", "News sources"),
    "selected_sources.fundamentals": ("财务资料", "Fundamentals"),
}


def _market_source_unavailable(checks):
    """Collapse only a wholly unavailable market source, not mixed input problems."""
    expected = {
        "market_verification": {"provider_unavailable", "verification_quality_unknown"},
        "indicator_warmup": {"provider_unavailable", "verification_quality_unknown"},
        "selected_sources.market": {"provider_unavailable", "unknown_source_provenance"},
    }
    unresolved = [check for check in checks if check["required"] and check["status"] != "passed"]
    return (
        len(unresolved) == len(expected)
        and {check["key"] for check in unresolved} == expected.keys()
        and all(
            check["status"] == "unavailable"
            and set(check["reason_codes"]) == expected[check["key"]]
            for check in unresolved
        )
    )


def _confirmed_market(assessment, evidence, *, zh):
    passed = {check["key"]: check for check in assessment["checks"] if check["status"] == "passed"}
    if (
        not {"temporal_availability", "market_verification", "selected_sources.market"}
        <= passed.keys()
    ):
        return ""
    ids = passed["market_verification"]["evidence_ids"]
    if len(ids) != 1:
        return ""
    record = next((item for item in evidence["records"] if item["id"] == ids[0]), None)
    if record is None:
        return ""
    for source in record["sources"]:
        if source["provider"] != "local_calculation" or not source["data_sha256"]:
            continue
        quality = parse_json(evidence["artifacts"][source["data_sha256"]]["payload"])
        if isinstance(quality, dict) and quality.get("kind") == "market_verification_quality":
            break
    else:
        return ""
    close = validate_market_observations(quality, record, evidence)
    if close is None:
        return ""
    day = quality["rows"]["latest_usable_date"]
    basis = quality["price_basis"]["value"]
    basis_label = {
        "forward_adjusted_ohlcv": ("前复权", "forward-adjusted"),
        "unadjusted_ohlcv": ("未复权", "unadjusted"),
    }.get(basis)
    convention = (f"（{basis_label[0]}）" if zh else f" ({basis_label[1]})") if basis_label else ""
    text = (
        f"最近一条通过完整性检查的日线为 {day}，收盘值 {close:.8g}{convention}。"
        if zh
        else f"The latest daily bar that passed the input checks was {day}, with a close of {close:.8g}{convention}."
    )
    average = quality["indicator_assessments"].get("close_50_sma")
    if average and average["status"] == "available":
        average_value = average["value"]
        comparison = (
            ("低于", "below")
            if close < average_value
            else (("高于", "above") if close > average_value else ("等于", "equal to"))
        )
        text += (
            f"收盘值{comparison[0]}本轮计算的同日 50 日均线（{average_value:.8g}）。"
            if zh
            else f" The close was {comparison[1]} the 50-day moving average computed for that date ({average_value:.8g})."
        )
    return f"{text} [E:{record['id']}]"


def render_review_brief(
    assessment=None, *, output_language="English", unsafe_requests=(), evidence=None
):
    """Explain unresolved requirements without changing the gate or saved assessment."""
    zh = output_language.strip().casefold() in {
        "zh",
        "zh-cn",
        "zh-hans",
        "chinese",
        "simplified chinese",
        "中文",
        "简体中文",
    }
    language = 0 if zh else 1
    bullets = []
    unresolved_reasons = set()
    market_unavailable = bool(
        assessment and not unsafe_requests and _market_source_unavailable(assessment["checks"])
    )

    def citations(ids):
        # A couple of relevant receipts are enough for the reading view; the
        # complete requirements and reference set remain in the saved assessment.
        selected = sorted({item for item in ids if re.fullmatch(r"ev-[a-f0-9]{32}", item)})[:2]
        return " " + " ".join(f"[E:{item}]" for item in selected) if selected else ""

    if assessment is None:
        bullets.append(
            "本次研究缺少可核对的输入记录。"
            if zh
            else "The inputs for this run were not recorded for review."
        )
    elif market_unavailable:
        market = next(
            check for check in assessment["checks"] if check["key"] == "market_verification"
        )
        bullets.append(
            (
                "行情数据未能获取，暂时无法形成有依据的判断。"
                if zh
                else "Market data could not be retrieved, so an evidence-backed judgment is not available."
            )
            + citations(market["evidence_ids"])
        )
    else:
        groups = {}
        market_reasons = set()
        for check in assessment["checks"]:
            if not check["required"] or check["status"] == "passed":
                continue
            reasons = set(check["reason_codes"])
            unresolved_reasons.update(reasons)
            if check["key"] == "market_verification":
                market_reasons = reasons
            if check["key"] == "indicator_warmup":
                reasons -= market_reasons
                if not reasons:
                    continue
            reason_key = tuple(sorted(reasons))
            labels, refs = groups.setdefault(reason_key, ([], set()))
            labels.append(CHECK_LABELS.get(check["key"], ("研究资料", "Research inputs"))[language])
            refs.update(check["evidence_ids"])
        for reasons, (labels, refs) in groups.items():
            descriptions = [
                REASON_LABELS.get(reason, ("仍有资料无法核对", "some inputs remain unchecked"))[
                    language
                ]
                for reason in reasons
            ]
            explanation = ("；" if zh else "; ").join(descriptions) or (
                "仍有资料无法核对" if zh else "some inputs remain unchecked"
            )
            bullets.append(
                ("、" if zh else ", ").join(labels)
                + ("：" if zh else ": ")
                + explanation
                + ("。" if zh else ".")
                + citations(refs)
            )
    if unsafe_requests:
        bullets.insert(
            0,
            (
                "尚不能确认部分资料对应当前研究标的，需核对证券代码和交易所。"
                if zh
                else "Some requested data cannot be matched to this instrument. Check the symbol and exchange."
            )
            + citations(unsafe_requests),
        )
    if not bullets:
        bullets.append("资料尚需核对。" if zh else "Research inputs still need review.")
    confirmed = (
        _confirmed_market(assessment, evidence, zh=zh)
        if assessment and evidence and not unsafe_requests
        else ""
    )
    next_step = (
        "补齐并核对以上资料后重新分析。现有研究可供查阅，尚不能作为买卖建议。"
        if zh
        else "Resolve these gaps and rerun the analysis. Existing research remains available, but does not support a trading recommendation."
    )
    if market_unavailable:
        next_step = (
            "稍后重新分析。若仍无法获取行情，请检查数据源设置与连接。"
            if zh
            else "Try the analysis again later. If market data remains unavailable, check the data-source settings and connection."
        )
    elif assessment is None:
        next_step = (
            "重新运行分析，保存资料后再形成结论。"
            if zh
            else "Run the analysis again with recorded inputs before forming a conclusion."
        )
    elif "historical_availability_unknown" in unresolved_reasons:
        next_step = (
            "历史复盘需先取得能核对当时披露时间的资料，再重新分析。"
            "若你要评估当前机会，请新建以今天为研究日期的分析；其余资料缺口仍需核对。"
            if zh
            else "Before rerunning historical research, obtain sources with publication times "
            "that establish availability at the research date. To assess the current opportunity, "
            "start a new analysis dated today. The other input gaps still need review."
        )
    return (
        "Rating: REVIEW\n\n"
        + (
            ("## 已确认的行情观察\n\n" if zh else "## Confirmed market observation\n\n")
            + confirmed
            + "\n\n"
            if confirmed
            else ""
        )
        + ("## 暂不形成买卖建议\n\n" if zh else "## Recommendation withheld\n\n")
        + "\n".join("- " + item for item in bullets)
        + ("\n\n## 下一步\n\n" if zh else "\n\n## Next step\n\n")
        + next_step
    )
