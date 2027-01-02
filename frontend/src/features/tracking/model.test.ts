import { describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import type { ReportVersion } from "@/lib/types";
import {
  createPlan,
  emptyBook,
  upsert,
  versions,
  exposures,
  revisePlan,
  trackingRows,
  acknowledge,
  focusLabel,
} from "./model";
import { language } from "./labels";

const now = new Date("2025-02-14T09:00Z");

function fixture() {
  const task = createFictionalDemoTask("zh");
  task.origin = "analysis";
  const report = task.reportVersions[0];
  report.researchReadiness = { status: "ready", recommendation_allowed: true } as ReportVersion["researchReadiness"];
  const plan = createPlan({ task, version: report }, now);
  const book = upsert(emptyBook(), plan);
  return { task, report, plan, book };
}

describe("tracking saved research", () => {
  it("does not subscribe automatically and defaults to watching without requests", () => {
    const { task, plan } = fixture();
    expect(trackingRows(emptyBook(), [task], now)).toEqual([]);
    expect(plan).toMatchObject({ held: false, frequency: "weekly", quotes: false, weight: null, level: null });
  });

  it("keeps the baseline and selects by report date, breaking ties by version number", () => {
    const { task, report, book } = fixture();
    const old = { ...report, id: "backtest", versionNumber: 3, task: { ...report.task, analysisDate: "2024-01-01" } };
    const current = { ...report, id: "new", versionNumber: 2, decision: "Buy" };
    task.reportVersions.push(old, current);
    expect(versions(task)).toEqual([current, report, old]);
    const row = trackingRows(book, [task], now)[0];
    expect(row).toMatchObject({ changed: true, pending: true, freshReport: true });
    expect(row.previous).toBe(report);
    expect(row.baseline).toBe(report);
    expect(row.current).toBe(current);
    expect(trackingRows(acknowledge(book, row), [task], now)[0].pending).toBe(false);
    current.run = { ...report.run!, benchmarkTicker: "OTHER" };
    expect(trackingRows(book, [task], now)[0]).toMatchObject({ changed: false, scopeChange: true });
    current.run = report.run;
    current.decision = "REVIEW";
    expect(trackingRows(book, [task], now)[0]).toMatchObject({ changed: false, issue: "review" });
  });

  it("does not attach a missing version to another task, another symbol or a demo", () => {
    const { task, report, book } = fixture();
    const other = { ...task, id: "other" };
    for (const candidate of [
      other,
      { ...task, ticker: "OTHER" },
      { ...task, origin: "demo" as const },
      { ...task, reportVersions: [{ ...report, id: "other" }] },
      { ...task, reportVersions: [report, report] },
    ]) {
      expect(trackingRows(book, [candidate], now)[0]).toMatchObject({
        issue: "missing",
        current: undefined,
        task: undefined,
      });
    }
  });

  it.each([
    ["Buy", "评估买入", "评估加仓"],
    ["Overweight", "评估买入", "评估加仓"],
    ["Hold", "继续观察", "继续持有"],
    ["Underweight", "暂缓买入", "评估减仓"],
    ["Sell", "暂缓买入", "评估卖出"],
    ["REVIEW", "待复核", "待复核"],
    ["invented", "待复核", "待复核"],
  ])("uses %s only in the context of a position", (decision, watch, hold) => {
    const { task, report, book, plan } = fixture();
    report.decision = decision;
    const t = language(true);
    expect(focusLabel(trackingRows(book, [task], now)[0], t)).toBe(watch);
    plan.held = true;
    expect(focusLabel(trackingRows(book, [task], now)[0], t)).toBe(hold);
  });

  it("requires timely input checks and a final section", () => {
    const { task, report, book } = fixture();
    const label = (date = now) => focusLabel(trackingRows(book, [task], date)[0], language(false));
    expect(label(new Date("2025-04-01T12:00Z"))).toBe("Reassess");
    expect(label(new Date("2025-01-01T12:00Z"))).toBe("Reassess");
    report.reportSections.final_trade_decision = " ";
    expect(label()).toBe("Check inputs");
    report.reportSections.final_trade_decision = "Fictional";
    report.researchReadiness!.recommendation_allowed = false;
    expect(label()).toBe("Check inputs");
    report.researchReadiness = undefined;
    expect(label()).toBe("Check inputs");
  });

  it("does not dismiss a scheduled decision review by reading a brief", () => {
    const { task, book, plan, report } = fixture();
    book.entries.push({
      id: "entry",
      ticker: plan.ticker,
      taskId: task.id,
      demo: false,
      held: false,
      weight: null,
      version: report.id,
      asOf: report.task.analysisDate,
      created: "2025-02-11",
      due: "2025-02-12",
      intent: "wait",
      reason: "Fictional",
      rating: "Hold",
    });
    plan.seenSession = "2025-01-03";
    const row = trackingRows(book, [task], now)[0];
    expect(row).toMatchObject({ unread: true, scheduled: true, reminders: 1 });
    const read = acknowledge(book, row);
    expect(trackingRows(read, [task], now)[0]).toMatchObject({ pending: true, unread: false, reminders: 1 });
    read.entries[0].review = { date: "2025-02-14", note: "Reviewed", version: report.id, rating: "Hold" };
    expect(trackingRows(read, [task], now)[0].pending).toBe(false);
  });

  it("keeps partial weights, rejects duplicates and ignores demo positions", () => {
    const { plan, task, book, report } = fixture();
    Object.assign(plan, { held: true, weight: 8.2, sector: "Energy" });
    const other = { ...plan, id: "other", ticker: "OTHER", sector: "energy", weight: 6.8 };
    const partial = { ...other, id: "partial", ticker: "PARTIAL", weight: null };
    const demo = { ...plan, id: "demo", demo: true, weight: 98 };
    book.plans.push(other, partial, demo);
    book.limit = 15;
    expect(exposures(book.plans)).toEqual([
      { key: "energy", items: [plan, other, partial], total: 15, partial: true },
    ]);
    report.decision = "Buy";
    const row = trackingRows(book, [task], now)[0];
    expect(row.concentrated).toBe(true);
    expect(focusLabel(row, language(false))).toBe("Check exposure");
    expect(() => upsert(book, { ...plan, id: "duplicate" })).toThrow("duplicate");
    for (const weight of [94, 0, -3, NaN]) expect(() => upsert(book, { ...plan, weight })).toThrow("weight");
    expect(revisePlan(plan, { ...plan, held: false }, now).weight).toBeNull();
  });
});
