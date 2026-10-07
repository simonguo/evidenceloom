"""Shared writing guidance for research inputs to the final decision.

These are model instructions, not truncation or factual-validation rules.
Full source records remain in the evidence bundle.
"""

RESEARCH_BRIEF = """
Write a concise research brief, not an exhaustive report. Aim for at most
600 Chinese characters or 350 English words, excluding source citation IDs.
Use four short sections: assessment; up to three decisive facts; material
limitations or conflicting evidence; what evidence would change the assessment.
Keep the dates, units, comparison periods and supplied [E:...] citations needed
to check each material fact. Distinguish observed facts, calculations and
interpretation. Never invent a citation, missing figure or source coverage.
Prioritize decision-relevant facts over background, indicator tutorials, raw
tables and repeated summaries. Mention an unavailable source once and explain
its effect on the assessment. Missing data is not evidence of a negative event.
Do not hide material uncertainty to meet the length target. If evidence cannot
support an assessment, state the gap briefly instead of filling every section.
This role supplies research, not the final trading decision: do not add Rating,
Recommendation, Action or FINAL TRANSACTION PROPOSAL labels or buy/sell advice.
"""

DEBATE_BRIEF = """
Give a concise contribution, aiming for at most 350 Chinese characters or 220
English words, excluding citation IDs. State your thesis, at most two decisive
reasons, one material challenge to an actual opposing argument (if present),
and the evidence that would change your view. Preserve relevant dates, units
and supplied [E:...] citations. Do not repeat the source reports or the debate
history. Treat your assigned stance as a hypothesis: concede when evidence
does not support it. Do not invent facts, price targets, position sizes,
confidence percentages or an opposing argument. Missing evidence remains a
limitation even when another analyst has expressed certainty. This is advice
to the decision maker, not a final Rating/Recommendation/Action declaration.
"""
