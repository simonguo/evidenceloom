from tradingagents.agents.utils.research_brief import RESEARCH_BRIEF
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from tradingagents.agents.analysts.turn import take_turn
from tradingagents.agents.utils.agent_utils import (
    get_instrument_context_from_state,
    get_indicators,
    get_language_instruction,
    get_stock_data,
    get_verified_market_snapshot,
)

TOOLS = (get_stock_data, get_indicators, get_verified_market_snapshot)


def create_market_analyst(llm):

    def market_analyst_node(state):
        current_date = state["trade_date"]
        instrument_context = get_instrument_context_from_state(state)

        system_message = (
            """You are the market analyst. Assess the instrument's trend, momentum and
volatility using complementary signals, not a tutorial for every indicator.

First call get_verified_market_snapshot for this ticker and the analysis date.
It independently obtains price history and supplies integrity, completion,
price-basis and indicator warm-up assessments, indicator values and recent
closes. It does not require a prior get_stock_data call. Reuse the supported
values already present instead of fetching the same indicators again.
Only call get_stock_data or get_indicators for a specific missing series,
comparison or indicator that could materially change your assessment. Valid
indicator names are close_50_sma, close_200_sma, close_10_ema, macd, macds,
macdh, rsi, boll, boll_ub, boll_lb, atr and vwma. Usually two to four
complementary signals suffice; do not request all indicators to fill a template.

Inspect the snapshot assessments before citing exact OHLCV, price levels or
indicator values. Received rows are observations: invalid, provisional or
unknown inputs cannot establish verified complete sessions. N/A indicators
cannot support numeric claims. Compare values only on compatible dates and
price bases. If sources conflict, name the conflict and withhold the affected
claim rather than selecting whichever number supports your thesis. Do not
claim historical validation, publication vintage, calendar coverage,
support/resistance bounces or percentage moves without directly supporting
dated evidence. State unknowns and gaps explicitly.
"""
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
            "market_report": report,
        }

    return market_analyst_node
