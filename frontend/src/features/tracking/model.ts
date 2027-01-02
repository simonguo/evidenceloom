import { normalizeRating } from "@/components/task-center/decisions";
import { localResearchDate } from "@/lib/analysis";
import { inputState } from "@/features/research-readiness/lib/input-state";
import type { AnalysisTask, ReportVersion } from "@/lib/types";
import { dateValid, marketOf, schedule, shift } from "./calendar";
import type { Book, Plan, Source, Text } from "./types";

export const emptyBook = (): Book => ({ version: 1, plans: [], entries: [], limit: null });
export function matches(plan: Pick<Plan, "ticker" | "demo">, task: AnalysisTask) {
  return plan.ticker === task.ticker && plan.demo === (task.origin === "demo") && task.assetType === "stock";
}

export function versions(task: AnalysisTask) {
  if (task.assetType !== "stock" || !task.reportVersions?.length) return [];
  const ids = new Set<string>();
  const list = task.reportVersions.filter((v) => v.task.assetType === "stock" && v.task.ticker === task.ticker);
  for (const v of list) {
    if (!v.id || ids.has(v.id) || !dateValid(v.task.analysisDate)) return [];
    ids.add(v.id);
  }
  // An old backtest saved later cannot take over current research.
  return list.sort(
    (a, b) => b.task.analysisDate.localeCompare(a.task.analysisDate) || b.versionNumber - a.versionNumber,
  );
}

export function createPlan({ task, version }: Source, now: Date): Plan {
  const market = marketOf(task.ticker);
  const { slot, session } = schedule(market, "weekly", now);
  return {
    id: crypto.randomUUID(),
    taskId: task.id,
    ticker: task.ticker,
    name: version.task.instrumentName || task.instrumentName,
    demo: task.origin === "demo",
    baseline: version.id,
    seenVersion: version.id,
    seenSession: slot,
    market,
    frequency: "weekly",
    held: false,
    weight: null,
    sector: "",
    note: "",
    paused: false,
    quotes: false,
    level: null,
    direction: "above",
    ruleStart: session,
  };
}
export function revisePlan(previous: Plan, draft: Plan, now: Date): Plan {
  const reset =
    draft.market !== previous.market || draft.frequency !== previous.frequency || draft.paused !== previous.paused;
  const ruleChanged =
    draft.level !== previous.level ||
    draft.direction !== previous.direction ||
    draft.market !== previous.market ||
    draft.paused !== previous.paused ||
    draft.quotes !== previous.quotes;
  const { slot, session } = schedule(draft.market, draft.frequency, now);
  return {
    ...draft,
    weight: draft.held ? draft.weight : null,
    level: draft.quotes ? draft.level : null,
    seenVersion: previous.seenVersion,
    seenSession: reset ? slot : previous.seenSession,
    seenIssue: ruleChanged ? undefined : previous.seenIssue,
    ruleStart: ruleChanged ? session : previous.ruleStart,
    quote:
      !draft.quotes || draft.market !== previous.market
        ? undefined
        : ruleChanged && previous.quote
          ? { ...previous.quote, crossed: undefined }
          : previous.quote,
  };
}
export function upsert(book: Book, plan: Plan): Book {
  if (plan.weight !== null && (!plan.held || !Number.isFinite(plan.weight) || plan.weight <= 0 || plan.weight > 100))
    throw Error("weight");
  if (book.plans.some((p) => p.id !== plan.id && p.ticker === plan.ticker && p.demo === plan.demo))
    throw Error("duplicate");
  const plans = book.plans.some((p) => p.id === plan.id)
    ? book.plans.map((p) => (p.id === plan.id ? plan : p))
    : [plan, ...book.plans];
  if (weightOf(plans.filter((p) => !p.demo)) > 100) throw Error("weight");
  return { ...book, plans };
}
export function weightOf(plans: Plan[]) {
  return plans.reduce((sum, p) => sum + Math.round((p.weight || 0) * 100), 0) / 100;
}
export function exposures(plans: Plan[]) {
  const sectors = new Map<string, Plan[]>();
  for (const p of plans) {
    if (!p.held || p.demo) continue;
    const key = p.sector.trim().toLowerCase();
    if (!sectors.has(key)) sectors.set(key, []);
    sectors.get(key)!.push(p);
  }
  return [...sectors.entries()]
    .map(([key, items]) => ({ key, items, total: weightOf(items), partial: items.some((p) => !p.weight) }))
    .sort((a, b) => b.total - a.total);
}
export function rating(v?: ReportVersion) {
  return v?.reportSections.final_trade_decision?.trim() ? normalizeRating(v.decision) : "";
}
function qualified(v?: ReportVersion) {
  return (
    !!v &&
    inputState(v) === "ready" &&
    !v.identityValidation &&
    !v.numericValidation &&
    !!rating(v) &&
    rating(v) !== "REVIEW"
  );
}
function sameScope(a: ReportVersion, b: ReportVersion) {
  const scope = (v: ReportVersion) =>
    JSON.stringify([
      [...v.task.analysts].sort(),
      v.task.researchDepth,
      v.task.outputLanguage,
      v.run?.coreStockApis,
      v.run?.technicalIndicators,
      v.run?.newsData,
      v.run?.fundamentalData,
      v.run?.maxDebateRounds,
      v.run?.maxRiskRounds,
      v.run?.benchmarkTicker,
      v.run?.holdingPeriodDays,
      v.run?.llmProvider,
      v.run?.deepThinkLlm,
      v.run?.quickThinkLlm,
    ]);
  return scope(a) === scope(b);
}

export function trackingRows(book: Book, tasks: AnalysisTask[], now: Date) {
  if (!book.plans.length) return [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const weights = new Map(exposures(book.plans).map((group) => [group.key, group.total]));
  const clocks = new Map<string, ReturnType<typeof schedule>>();
  const due = new Map<string, number>();
  const today = localResearchDate(now);
  for (const entry of book.entries) {
    if (entry.due && !entry.review && entry.due <= today) due.set(entry.taskId, (due.get(entry.taskId) || 0) + 1);
  }
  return book.plans.map((plan) => {
    const task = byId.get(plan.taskId);
    const reports = task && matches(plan, task) ? versions(task) : [];
    const baseline = reports.find((v) => v.id === plan.baseline);
    const current = baseline ? reports[0] : undefined;
    const previous = current ? reports[1] : undefined;
    const clockKey = plan.market + plan.frequency;
    if (!clocks.has(clockKey)) clocks.set(clockKey, schedule(plan.market, plan.frequency, now));
    const clock = clocks.get(clockKey)!;
    const decision = rating(current);
    const inputs = current ? inputState(current) : "unknown";
    const scopeChange = !!current && !!previous && !sameScope(current, previous);
    const changed =
      !!current &&
      !!previous &&
      qualified(current) &&
      qualified(previous) &&
      !scopeChange &&
      decision !== rating(previous);
    const freshReport = !!current && current.id !== plan.seenVersion;
    const stale =
      !!current &&
      !plan.demo &&
      (current.task.analysisDate > today ||
        current.task.analysisDate < shift(today, -Math.max(1, Math.min(current.run?.holdingPeriodDays || 7, 30))));
    const weight = !plan.demo && plan.sector ? weights.get(plan.sector.toLowerCase()) || 0 : 0;
    const concentrated = book.limit !== null && weight >= book.limit;
    const check = plan.quote?.status;
    const issue = !current
      ? "missing"
      : check === "unavailable" || check === "delayed"
        ? check
        : stale
          ? "old"
          : !plan.demo && !qualified(current)
            ? "review"
            : concentrated
              ? "limit"
              : "";
    const reminders = due.get(plan.taskId) || 0;
    const scheduled = !!clock.slot && clock.slot > plan.seenSession;
    const unread =
      !plan.paused && (scheduled || freshReport || !!plan.quote?.crossed || (!!issue && issue !== plan.seenIssue));
    return {
      plan,
      task: current ? task : undefined,
      baseline,
      current,
      previous,
      decision,
      inputs,
      changed,
      scopeChange,
      stale,
      weight,
      concentrated,
      clock,
      issue,
      freshReport,
      scheduled,
      reminders,
      unread,
      pending: unread || reminders > 0,
    };
  });
}
export type Row = ReturnType<typeof trackingRows>[number];

export function focusLabel(row: Row, t: Text) {
  if (!row.current) return t("报告缺失", "Report missing");
  if (row.plan.paused) return t("已暂停", "Paused");
  if (!row.plan.demo && !qualified(row.current)) return t("待复核", "Check inputs");
  if (row.stale || row.plan.quote?.crossed) return t("重新评估", "Reassess");
  if (row.issue === "unavailable" || row.issue === "delayed") return t("核对行情", "Verify prices");
  const held = row.plan.held;
  switch (row.decision) {
    case "Buy":
    case "Overweight":
      if (row.concentrated) return t("先看集中度", "Check exposure");
      return held ? t("评估加仓", "Review adding") : t("评估买入", "Review entry");
    case "Hold":
      return held ? t("继续持有", "Hold") : t("继续观察", "Watch");
    case "Underweight":
      return held ? t("评估减仓", "Review trimming") : t("暂缓买入", "Wait");
    case "Sell":
      return held ? t("评估卖出", "Review exit") : t("暂缓买入", "Wait");
    default:
      return t("待复核", "Needs review");
  }
}
export function acknowledge(book: Book, row: Row): Book {
  const plan = book.plans.find((p) => p.id === row.plan.id);
  if (!plan) return book;
  const quote =
    plan.quote && plan.quote.crossed?.date === row.plan.quote?.crossed?.date
      ? { ...plan.quote, crossed: undefined }
      : plan.quote;
  return upsert(book, {
    ...plan,
    seenSession: row.clock.slot,
    seenVersion: row.current?.id || plan.seenVersion,
    seenIssue: row.issue,
    quote,
  });
}
