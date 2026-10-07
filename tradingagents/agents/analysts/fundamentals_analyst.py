from tradingagents.agents.utils.research_brief import RESEARCH_BRIEF
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from tradingagents.agents.analysts.turn import take_turn
from tradingagents.agents.utils.agent_utils import (
    get_instrument_context_from_state,
    get_balance_sheet,
    get_cashflow,
    get_fundamentals,
    get_income_statement,
    get_insider_transactions,
    get_language_instruction,
)

TOOLS = (
    get_fundamentals,
    get_balance_sheet,
    get_cashflow,
    get_income_statement,
    get_insider_transactions,
)


def create_fundamentals_analyst(llm):
    def fundamentals_analyst_node(state):
        current_date = state["trade_date"]
        instrument_context = get_instrument_context_from_state(state)

        system_message = (
            "You are the fundamentals analyst. Assess business performance, cash generation "
            "and balance-sheet risk using the latest financial periods supported by the sources. "
            "Use get_fundamentals for company information, get_balance_sheet, get_cashflow "
            "and get_income_statement for financial statements, and get_insider_transactions "
            "only when insider activity is relevant. Distinguish fiscal period from publication "
            "date; do not describe older statements as events from the past week. For calculated "
            "ratios, preserve the inputs, units and comparison periods. Do not substitute an "
            "insider transaction price for a current market price or infer current valuation "
            "when compatible share-count and price evidence are missing."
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
            "fundamentals_report": report,
        }

    return fundamentals_analyst_node
