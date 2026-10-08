"""Research Manager: turns the bull/bear debate into a structured investment plan for the trader."""

from __future__ import annotations

from tradingagents.agents.utils.research_scope import research_report, research_scope_context

from tradingagents.agents.schemas import ResearchPlan, render_research_plan
from tradingagents.agents.utils.agent_utils import (
    get_instrument_context_from_state,
    get_language_instruction,
)
from tradingagents.agents.utils.structured import (
    bind_structured,
    invoke_agent_output,
    NO_EXTERNAL_TOOLS,
)


def create_research_manager(llm):
    structured_llm = bind_structured(llm, ResearchPlan, "Research Manager")

    def research_manager_node(state) -> dict:
        instrument_context = get_instrument_context_from_state(state)
        history = state["investment_debate_state"].get("history", "")

        investment_debate_state = state["investment_debate_state"]
        research_briefs = "\n\n".join(
            f"{label}:\n{research_report(state, role, label)}"
            for role, label in (
                ("market", "Market brief"),
                ("fundamentals", "Fundamentals brief"),
                ("news", "News brief"),
                ("social", "Sentiment brief"),
            )
        )

        prompt = f"""As the Research Manager and debate facilitator, your role is to critically evaluate this round of debate and deliver a clear, actionable investment plan for the trader.

{instrument_context}
{research_scope_context(state)}

---

**Rating Scale** (use exactly one):
- **Buy**: Strong conviction in the bull thesis; recommend taking or growing the position
- **Overweight**: Constructive view; recommend gradually increasing exposure
- **Hold**: Balanced view; recommend maintaining the current position
- **Underweight**: Cautious view; recommend trimming exposure
- **Sell**: Strong conviction in the bear thesis; recommend exiting or avoiding the position

Weigh the opposing cases on their evidence, independent of speaking order. Conflict alone is not a reason to Hold: choose the stronger supported case. Choose Hold when the evidence remains balanced or too thin to support a call; do not manufacture a direction to appear decisive. This is an intermediate research recommendation, not permission to execute a trade.

**Analyst briefs:**
{research_briefs}

The debate below contains interpretations, not new source evidence. Check its factual assertions against the analyst briefs. Preserve dates, units, uncertainty and supplied citation IDs. Do not promote a provisional observation to a completed close, transfer a citation to a different metric, or repeat an unsupported claim because both debaters agree. These briefs are summaries, not independent verification of the underlying sources. If a material claim cannot be supported here, identify the gap instead of filling it from memory.

---

**Debate History:**
{history}

Return a short hand-off: Recommendation, Rationale and Strategic Actions. For plain-text output, begin with **Recommendation**: followed by exactly one canonical rating from the scale above. Aim for at most 300 Chinese characters or 180 English words, excluding citations. The rationale should state the decisive reason and the strongest counterargument in two or three sentences. Select one driving fact and one counterfact rather than copying every figure. Attach the relevant citation to each fact separately; do not group unrelated figures under a shared citation. Strategic actions should contain at most two conditional next steps, including what evidence would change the view. Do not retell the debate, repeat the rating inside prose, or add a second summary.

The research team does not know the caller's holdings, cash, risk budget or standard allocation. Do not invent any allocation, percentage, multiplier, trade size, price target or stop level. Give qualitative conditions for the trader to assess; quantitative execution requires supported prices and the caller's constraints. {NO_EXTERNAL_TOOLS}""" + get_language_instruction()

        output = invoke_agent_output(
            structured_llm,
            llm,
            prompt,
            ResearchPlan,
            render_research_plan,
            "Research Manager",
        )
        investment_plan = output.text

        new_investment_debate_state = {
            "judge_decision": investment_plan,
            "history": investment_debate_state.get("history", ""),
            "bear_history": investment_debate_state.get("bear_history", ""),
            "bull_history": investment_debate_state.get("bull_history", ""),
            "current_response": investment_plan,
            "count": investment_debate_state["count"],
        }

        return {
            "investment_debate_state": new_investment_debate_state,
            "investment_plan": investment_plan,
            "output_quality": {"research_manager": output.quality},
        }

    return research_manager_node
