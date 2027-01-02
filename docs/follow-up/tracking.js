const labels = {
  Buy: ["买入", "Buy"],
  Overweight: ["超配", "Overweight"],
  Hold: ["持有", "Hold"],
  Underweight: ["低配", "Underweight"],
  Sell: ["卖出", "Sell"],
  REVIEW: ["暂不判断", "Withheld"],
};
const cadence = {
  daily: ["每日收盘", "Every close"],
  weekly: ["周五收盘", "Friday close"],
  events: ["仅重要变化", "Changes only"],
};
const choices = {
  watch: ["继续观察", "Watch"],
  enter: ["考虑买入", "Consider entry"],
  wait: ["暂缓买入", "Wait"],
  keep: ["继续持有", "Hold"],
  add: ["考虑加仓", "Consider adding"],
  trim: ["考虑减仓", "Consider trimming"],
  exit: ["考虑卖出", "Consider exiting"],
  check: ["核实数据", "Verify data"],
};
function initialState() {
  const plans = {};
  stories.slice(0, 5).forEach(({ id }, i) => {
    const weight = [8, 0, 5, 9, 0][i];
    plans[id] = {
      held: !!weight,
      weight,
      pace: i < 3 ? "daily" : "weekly",
      seen: -1,
      start: -1,
      note: null,
      level: i === 4 ? 32 : null,
      direction: "up",
    };
  });
  return { plans, journal: [], limit: 15, day: 0 };
}
function closeAt(stock, day) {
  return stock.closes.at(day - sessions.length);
}
function reportsAt(stock, day) {
  return stock.reports.filter((r) => r.date <= sessions[day]);
}
function exposure(state, sector) {
  const sum = stories.reduce(
    (total, s) => total + (s.sector === sector || !sector ? state.plans[s.id]?.weight || 0 : 0),
    0,
  );
  return Math.round(sum * 10) / 10;
}
function crosses(stock, plan, day) {
  if (!plan.level || day <= plan.start) return false;
  const a = closeAt(stock, day - 1),
    b = closeAt(stock, day);
  return plan.direction === "up" ? a < plan.level && b >= plan.level : a > plan.level && b <= plan.level;
}
function contextFor(rating, held, concentrated) {
  switch (rating) {
    case "Buy":
    case "Overweight":
      if (concentrated) return ["limit", ["先看集中度", "Check exposure"]];
      return held ? ["add", ["评估加仓", "Review adding"]] : ["enter", ["评估买入", "Review entry"]];
    case "Hold":
      return held ? ["keep", choices.keep] : ["watch", choices.watch];
    case "Underweight":
      return held ? ["trim", ["评估减仓", "Review trimming"]] : ["wait", choices.wait];
    case "Sell":
      return held ? ["exit", ["评估卖出", "Review exit"]] : ["wait", choices.wait];
    default:
      return ["check", ["待复核", "Needs review"]];
  }
}
// Only a saved report can change the rating. Crossing a rule is a separate observation.
function rowFor(stock, state) {
  const plan = state.plans[stock.id];
  const day = state.day,
    history = reportsAt(stock, day);
  const report = history.at(-1),
    previous = history.at(-2);
  const concentrated = exposure(state, stock.sector) >= state.limit;
  const [kind, action] = contextFor(report.rating, plan.held, concentrated);
  const events = [];
  for (let d = plan.seen + 1; d <= day; d++) {
    const newer = history.find((r) => r.date === sessions[d]);
    if (newer) {
      const prior = history[newer.version - 2];
      if (newer.rating === "REVIEW") events.push({ d, type: "gap" });
      else if (prior?.rating === "REVIEW") events.push({ d, type: "restored" });
      else if (prior && prior.rating !== newer.rating) events.push({ d, type: "changed" });
    }
    if (crosses(stock, plan, d)) events.push({ d, type: "price" });
  }
  const due = state.journal.filter((j) => j.id === stock.id && j.due && j.due <= sessions[day] && !j.closed);
  const scheduled = plan.pace === "daily" || (plan.pace === "weekly" && day === 0);
  const close = closeAt(stock, day);
  const change = 100 * (close / closeAt(stock, day - 1) - 1);
  return {
    stock,
    plan,
    history,
    previous,
    report,
    close,
    change,
    events,
    due,
    concentrated,
    kind,
    action,
    pending: events.length > 0 || due.length > 0,
    scheduled,
  };
}
function tracked(state) {
  return stories.filter((stock) => state.plans[stock.id]).map((stock) => rowFor(stock, state));
}
function nextCheck(plan, day) {
  if (plan.pace === "events") return ["有重要变化时", "On a material change"];
  const date = plan.pace === "weekly" ? "02/28" : sessions[day + 1]?.slice(5).replace("-", "/") || "02/26";
  return [`${date} 收盘后`, `${date} after close`];
}
