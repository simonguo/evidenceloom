"""Trader: turns the Research Manager's investment plan into a concrete transaction proposal."""

from __future__ import annotations

import functools

from langchain_core.messages import AIMessage

from tradingagents.agents.schemas import TraderProposal, render_trader_proposal
from tradingagents.agents.utils.agent_utils import (
    get_instrument_context_from_state,
    get_language_instruction,
)
from tradingagents.agents.utils.structured import (
    bind_structured,
    invoke_agent_output,
    NO_EXTERNAL_TOOLS,
    portfolio_context,
)


def create_trader(llm):
    structured_llm = bind_structured(llm, TraderProposal, "Trader")

    def trader_node(state, name):
        company_name = state["company_of_interest"]
        instrument_context = get_instrument_context_from_state(state)
        investment_plan = state["investment_plan"]
        market_report = (
            state.get("market_report", "")
            or "No technical market report was provided; do not invent price levels."
        )

        messages = [
            {
                "role": "system",
                "content": (
                    "You are a trading agent analyzing market data to make investment decisions. "
                    "Based on your analysis, provide a specific recommendation to buy, sell, or hold. "
                    "Anchor your reasoning in the analysts' reports and the research plan. "
                    "Ground entry and stop-loss in the technical market report. State them as "
                    "absolute prices in the quote currency, never percentages or ranges; "
                    "convert a percentage distance to its absolute price or omit the field. "
                    "Keep the proposal concise: two to four sentences explaining the action, "
                    "the main risk and a condition for reassessment. Preserve dates and citations. "
                    "Treat the research plan as a proposal, not proof of facts or caller holdings. "
                    "Reject unsupported allocations or price levels in that plan. Without explicit "
                    "caller portfolio and risk constraints, omit position_sizing and do not put "
                    "assumed allocation percentages or trade sizes in the reasoning. "
                    "Choose the action supported now, not the action that might be appropriate "
                    "after an unconfirmed prerequisite. If the plan requires confirmation of "
                    "a completed close, event or other material condition that is still missing, "
                    "choose Hold and omit entry_price and stop_loss until that condition is met. "
                    "Do not use provisional observations as completed closes or execution prices. "
                    "An indicator value alone is not a validated entry or stop; preserve its date "
                    "and require the stated execution rationale. For plain-text output, begin with "
                    "Action: Buy, Action: Hold or Action: Sell as appropriate. "
                    + NO_EXTERNAL_TOOLS
                    + get_language_instruction()
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Based on a comprehensive analysis by a team of analysts, here is an investment "
                    f"plan tailored for {company_name}. {instrument_context} This plan incorporates "
                    f"insights from current technical market trends, macroeconomic indicators, and "
                    f"social media sentiment. Use this plan as a foundation for evaluating your next "
                    f"trading decision.\n\nTechnical Market Report:\n{market_report}\n\n"
                    f"{portfolio_context(state)}\n\nProposed Investment Plan: {investment_plan}\n\n"
                    f"Leverage these insights to make an informed and strategic decision."
                ),
            },
        ]

        output = invoke_agent_output(
            structured_llm,
            llm,
            messages,
            TraderProposal,
            render_trader_proposal,
            "Trader",
        )
        trader_plan = output.text

        return {
            "messages": [AIMessage(content=trader_plan)],
            "trader_investment_plan": trader_plan,
            "sender": name,
            "output_quality": {"trader": output.quality},
        }

    return functools.partial(trader_node, name="Trader")
