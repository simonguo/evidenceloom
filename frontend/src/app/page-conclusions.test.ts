import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import Page from "./page";

const control = vi.hoisted(() => ({ tasks: [] as AnalysisTask[], states: new Map<string, TaskDisplayStatus>(), language: "en" as "en" | "zh" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: () => ({
  settings: { systemLanguage: control.language }, sortedTasks: control.tasks, queuedTasks: [],
  getTask: (id: string) => control.tasks.find(task => task.id === id),
  getTaskDisplayStatus: (task: AnalysisTask) => control.states.get(task.id) ?? task.status,
  getQueuePosition: () => null,
}) }));
let element: HTMLDivElement, root: Root;
const render = () => act(async () => root.render(createElement(Page)));
const ids = () => [...element.querySelectorAll<HTMLElement>('tr[data-task-id]')].map(row => row.dataset.taskId);
const filter = (value: string) => act(async () => {
  const select = element.querySelector<HTMLSelectElement>("select")!;
  select.value = value; select.dispatchEvent(new Event("change", { bubbles: true }));
});
const result = (id: string) => element.querySelector(`tr[data-task-id="${id}"] td:last-child`)!;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); control.states.clear(); control.language = "en";
  const base = createFictionalDemoTask("en");
  const task = (id: string): AnalysisTask => ({ ...base, id, ticker: `FICT-${id}`, status: "completed", decision: "BUY", error: "",
    reportSections: { final_trade_decision: "CURRENT-FINAL-TEXT" }, reportVersions: [] });
  const current = task("current"), pending = task("pending"), noSaved = task("unconfirmed"), review = task("review"), partial = task("partial"), unknown = task("unknown"), missing = task("missing");
  const saved = { ...base.reportVersions[0], id: "saved-sell", versionNumber: 4, decision: "SELL", task: { ...base.reportVersions[0].task, ticker: "SAVED-TICKER", analysisDate: "2025-01-02" }, reportSections: { final_trade_decision: "SAVED-FINAL-TEXT" } };
  pending.reportVersions = [saved]; pending.error = "Current run interrupted";
  review.reportVersions = [{ ...saved, decision: "REVIEW", task: { ...saved.task, analysisDate: "" } }];
  partial.reportVersions = [saved, { ...saved, id: "latest-partial", versionNumber: 5, decision: "BUY", reportSections: {} }];
  unknown.decision = ""; missing.reportSections = {};
  control.tasks = [current, pending, noSaved, review, partial, unknown, missing];
  for (const id of ["pending", "unconfirmed", "review", "partial"]) control.states.set(id, "result_pending");
  element = document.createElement("div"); document.body.append(element); root = createRoot(element);
});
afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

it.each(["en", "zh"] as const)("separates confirmed current and dated historical judgments in the actual workspace (%s)", async language => {
  control.language = language;
  const frozen = JSON.stringify(control.tasks);
  await render();
  expect(result("current").textContent).toContain(language === "en" ? "Buy" : "买入");
  expect(result("current").textContent).toContain(language === "en" ? "This run's conclusion" : "本次结论");
  expect(result("pending").textContent).toContain(language === "en" ? "Sell" : "卖出");
  expect(result("pending").textContent).toContain(language === "en" ? "Saved report judgment" : "已存报告判断");
  expect(result("pending").textContent).toContain("SAVED-TICKER");
  expect(result("pending").querySelector("time")?.getAttribute("datetime")).toBe("2025-01-02");
  expect(result("pending").textContent).not.toContain("Current run interrupted");
  expect(element.querySelector('tr[data-task-id="pending"] td:nth-child(2)')?.textContent).toContain("Current run interrupted");
  for (const id of ["unconfirmed", "partial", "missing"]) {
    expect(result(id).textContent).toContain(language === "en" ? "No result yet" : "暂无结果");
    expect(result(id).textContent).not.toContain(language === "en" ? "Buy" : "买入");
  }
  expect(result("review").textContent).toContain(language === "en" ? "No recommendation" : "暂不判断");
  expect(result("review").textContent).toContain(language === "en" ? "Research date not recorded" : "研究日期未记录");
  expect(result("unknown").textContent).toContain(language === "en" ? "Review conclusion" : "查看结论");
  expect(element.textContent).not.toMatch(/CURRENT-FINAL-TEXT|SAVED-FINAL-TEXT/);
  expect(JSON.stringify(control.tasks)).toBe(frozen);
});

it("filters by the visible confirmed judgment and reacts to runtime overrides without replacing task objects", async () => {
  await render();
  for (const [choice, expected] of [["buy", ["current"]], ["sell", ["pending"]], ["review", ["review"]], ["none", ["unconfirmed", "partial", "unknown", "missing"]]] as const) {
    await filter(choice); expect(ids()).toEqual(expected);
  }
  await filter("buy");
  for (const state of ["idle", "queued", "starting", "running", "stopping", "stopped", "error", "result_pending", "cleanup_failed"] as const) {
    control.states.set("current", state);
    await render(); expect(ids()).toEqual([]);
  }
  control.states.delete("current");
  await render(); expect(ids()).toEqual(["current"]);
  control.states.delete("pending");
  await render(); expect(ids()).toEqual(["current", "pending"]);
  await filter("sell"); expect(ids()).toEqual([]);
  await filter("all"); expect(ids()).toEqual(control.tasks.map(task => task.id));
});

it("combines display status with rating and clears both filters from the empty result", async () => {
  await render();
  const selectStatus = async (value: string) => act(async () => {
    const select = element.querySelectorAll("select")[1];
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await selectStatus("result_pending");
  expect(ids()).toEqual(["pending", "unconfirmed", "review", "partial"]);
  await filter("sell");
  expect(ids()).toEqual(["pending"]);
  await selectStatus("completed");
  expect(ids()).toEqual([]);
  const clear = [...element.querySelectorAll("button")].find(button => button.textContent === "Clear filters");
  await act(async () => clear!.click());
  expect(ids()).toEqual(control.tasks.map(task => task.id));
  await act(async () => element.querySelectorAll<HTMLButtonElement>("dl button")[1].click());
  expect(ids()).toEqual(["current", "unknown", "missing"]);
});

it("keeps the illustrative chart outside the research history and updates the selected period", async () => {
  control.tasks = [];
  await render();
  expect(element.textContent).toContain("Fictional example");
  expect(element.textContent).toContain("Simulated chart");
  expect(element.querySelector('input[type="range"]')?.getAttribute("max")).toBe("99");
  const five = [...element.querySelectorAll("button")].find(button => button.textContent === "5D")!;
  await act(async () => five.click());
  expect(five.getAttribute("aria-pressed")).toBe("true");
  expect(element.querySelector('input[type="range"]')?.getAttribute("max")).toBe("24");
  expect(ids()).toEqual([]);
  expect(control.tasks).toEqual([]);
});
