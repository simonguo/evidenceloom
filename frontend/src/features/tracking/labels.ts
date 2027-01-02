import type { Text, Market, Frequency, Intent, Plan } from "./types";
import type { Row } from "./model";

export function language(zh: boolean): Text {
  return (cn, en) => (zh ? cn : en);
}
export const marketName = (market: Market, t: Text) =>
  ({
    Shanghai: t("上海", "Shanghai"),
    Hong_Kong: t("香港", "Hong Kong"),
    New_York: t("纽约", "New York"),
    local: t("本机时区", "Local time"),
  })[market];
export const paceName = (frequency: Frequency, t: Text) =>
  ({
    daily: t("每个工作日", "Weekdays"),
    weekly: t("每周五", "Fridays"),
    changes: t("仅重要变化", "Changes only"),
  })[frequency];
export const intentLabel = (intent: Intent, t: Text) =>
  ({
    watch: t("继续观察", "Watch"),
    buy: t("考虑买入", "Consider buying"),
    add: t("考虑加仓", "Consider adding"),
    hold: t("继续持有", "Hold"),
    reduce: t("考虑减仓", "Consider trimming"),
    sell: t("考虑卖出", "Consider selling"),
    wait: t("暂缓买入", "Wait"),
    verify: t("补充资料", "Verify data"),
  })[intent];
export function position(p: Pick<Plan, "held" | "weight">, t: Text) {
  return p.held ? t("持仓", "Held") + (p.weight ? ` ${p.weight}%` : "") : t("自选", "Watching");
}
export function reasons(row: Row, t: Text) {
  const list: string[] = [];
  if (row.reminders) list.push(t("复盘到期", "Review due"));
  if (row.plan.paused) return list;
  if (row.freshReport) list.push(row.changed ? t("评级变化", "Rating changed") : t("有新报告", "New report"));
  if (row.plan.quote?.crossed) list.push(t("价格越线", "Price crossed"));
  const issue = row.issue;
  if (issue && issue !== row.plan.seenIssue)
    list.push(
      {
        old: t("报告待更新", "Aging report"),
        review: t("资料待核实", "Check inputs"),
        limit: t("行业仓位达限", "Sector limit"),
        missing: t("报告缺失", "Report missing"),
        unavailable: t("行情不可用", "Price unavailable"),
        delayed: t("暂无当日行情", "No new close"),
      }[issue] || "",
    );
  if (row.scheduled) list.push(t("定期回看", "Scheduled check"));
  return list;
}
export function price(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}
