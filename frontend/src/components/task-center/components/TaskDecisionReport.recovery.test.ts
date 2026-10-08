import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { TaskDecisionReport } from "./TaskDecisionReport";

let element: HTMLDivElement, root: Root;
const history = vi.fn(), research = vi.fn();
const render = (task: AnalysisTask, status: TaskDisplayStatus, language: "zh" | "en" = "en") => act(async () => root.render(createElement(TaskDecisionReport, { task, status, language, onHistory: history, onResearch: research })));
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  history.mockReset(); research.mockReset();
  element = document.createElement("div"); document.body.append(element); root = createRoot(element);
});
afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

it.each([
  ["idle", "尚未开始分析", "Analysis not started", false],
  ["queued", "等待分析", "Waiting to start", false],
  ["starting", "正在启动分析", "Starting analysis", true],
  ["running", "分析进行中", "Analysis in progress", true],
  ["stopping", "正在停止分析", "Stopping analysis", true],
  ["stopped", "本次分析已停止", "This analysis stopped", false],
  ["result_pending", "分析结果待确认", "Analysis result unconfirmed", false],
  ["cleanup_failed", "结束状态待确认", "Stop status unconfirmed", false],
  ["error", "本次分析未完成", "This analysis did not finish", false],
  ["completed", "未保存最终结论", "No final conclusion saved", false],
] as const)("explains %s without presenting retained output as a current conclusion", async (status, zh, en, busy) => {
  const task = { ...createFictionalDemoTask("en"), reportVersions: [], decision: "BUY", reportSections: {
    final_trade_decision: status === "completed" ? "" : "UNCONFIRMED-CURRENT-OUTPUT",
  } };
  const original = JSON.stringify(task);
  for (const language of ["zh", "en"] as const) {
    await render(task, status, language);
    expect(element.querySelector("h3")?.textContent).toBe(language === "zh" ? zh : en);
    expect(element.textContent).not.toContain("UNCONFIRMED-CURRENT-OUTPUT");
    expect(element.querySelector("article")).toBeNull();
    expect(element.querySelector(".animate-spin") !== null).toBe(busy);
    expect(element.querySelector('[aria-label="Latest saved report"], [aria-label="最近保存的报告"]')).toBeNull();
  }
  await act(async () => element.querySelector<HTMLButtonElement>("button")!.click());
  expect(research).toHaveBeenCalledOnce(); expect(history).not.toHaveBeenCalled();
  expect(JSON.stringify(task)).toBe(original);
});

it.each(["zh", "en"] as const)("offers the newest saved version with its own date and judgment, without rendering its full report (%s)", async language => {
  const task = createFictionalDemoTask(language), original = task.reportVersions[0];
  const latest = { ...original, id: "saved-latest", versionNumber: 3, decision: "REVIEW", task: { ...original.task, ticker: "FROZEN", analysisDate: "2026-01-02" },
    reportSections: { final_trade_decision: "SAVED-FULL-REPORT" } };
  task.reportVersions = [latest, { ...original, versionNumber: 1 }];
  task.reportSections = { final_trade_decision: "RETAINED-RUN-TEXT" }; task.decision = "BUY";
  const frozen = JSON.stringify(task);
  await render(task, "stopped", language);
  const card = element.querySelector(`[aria-label="${language === "zh" ? "最近保存的报告" : "Latest saved report"}"]`)!;
  expect(card.textContent).toContain("v3"); expect(card.textContent).toContain("FROZEN");
  expect(card.querySelector("time")?.getAttribute("datetime")).toBe("2026-01-02");
  expect(card.textContent).toContain(language === "zh" ? "暂不判断" : "No recommendation");
  expect(element.textContent).not.toMatch(/SAVED-FULL-REPORT|RETAINED-RUN-TEXT/);
  await act(async () => card.querySelector<HTMLButtonElement>("button")!.click());
  expect(history).toHaveBeenCalledWith("saved-latest"); expect(research).not.toHaveBeenCalled();
  expect(JSON.stringify(task)).toBe(frozen);
  await render({ ...task, reportSections: { final_trade_decision: "CURRENT-COMPLETE" } }, "completed", language);
  expect(element.contains(card)).toBe(false);
});

it("does not promote a saved rating without final prose or silently substitute an older complete version", async () => {
  const task = createFictionalDemoTask("en"), original = task.reportVersions[0];
  task.reportVersions = [original, { ...original, id: "partial", versionNumber: 5, decision: "BUY", reportSections: {}, task: { ...original.task, analysisDate: "" } }];
  await render(task, "result_pending");
  const card = element.querySelector('[aria-label="Latest saved report"]')!;
  expect(card.textContent).toContain("v5");
  expect(card.textContent).toContain("No final conclusion saved");
  expect(card.textContent).toContain("Not recorded");
  expect(card.textContent).not.toContain("Buy");
  await act(async () => card.querySelector<HTMLButtonElement>("button")!.click());
  expect(history).toHaveBeenCalledWith("partial");
});
