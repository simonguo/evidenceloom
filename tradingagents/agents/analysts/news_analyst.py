from tradingagents.agents.utils.research_brief import RESEARCH_BRIEF
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from tradingagents.agents.analysts.turn import take_turn
from tradingagents.agents.utils.agent_utils import (
    get_instrument_context_from_state,
    get_global_news,
    get_language_instruction,
    get_news,
)

TOOLS = (get_news, get_global_news)


def create_news_analyst(llm):
    def news_analyst_node(state):
        current_date = state["trade_date"]
        asset_type = state.get("asset_type", "stock")
        asset_label = "company" if asset_type == "stock" else "asset"
        instrument_context = get_instrument_context_from_state(state)

        system_message = (
            f"You are the news analyst. Identify recent events from the past week that "
            f"materially affect this {asset_label}, rather than surveying the entire world. "
            "Use get_news(start_date, end_date) for this instrument (its ticker is supplied "
            "automatically) and get_global_news(curr_date, look_back_days, limit) when broader "
            "events have a clear link to the thesis. Distinguish event dates from publication "
            "dates and confirmed events from commentary. Do not replace unavailable news "
            "with remembered headlines or interpret a failed request as an absence of news."
            + RESEARCH_BRIEF
            + get_language_instruction()
        )

        prompt = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    "You are a helpful AI assistant, collaborating with other assistants."
                    " Use the provided tools to progress towards answering the question."
                    " If you are unable to fully answer, that's OK; another assistant with different tools"
                    " will help where you left off. Execute what you can to make progress."
                    " Report what your tools support; another agent decides the trade."
                    " You have access to the following tools: {tool_names}."
                    " The analysis date is {current_date}; treat it as now for all analysis "
                    "and tool-call date ranges. {instrument_context}\n{system_message}",
                ),
                MessagesPlaceholder(variable_name="messages"),
            ]
        )

        prompt = prompt.partial(system_message=system_message)
        prompt = prompt.partial(tool_names=", ".join(tool.name for tool in TOOLS))
        prompt = prompt.partial(current_date=current_date)
        prompt = prompt.partial(instrument_context=instrument_context)

        result, report = take_turn(prompt, llm, TOOLS, state["messages"])

        return {
            "messages": [result],
            "news_report": report,
        }

    return news_analyst_node
