import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyTask, defaultTaskDraft } from "@/lib/analysis";
import type { AnalysisTask } from "@/lib/types";
import type { ReportMarkdown } from "./ReportMarkdown";
import { TaskDecisionReport } from "./TaskDecisionReport";

const seen = vi.hoisted(() => ({ content: [] as string[] }));
vi.mock("./ReportMarkdown", async original => {
  const actual = await original<typeof import("./ReportMarkdown")>();
  return { ReportMarkdown: (props: ComponentProps<typeof ReportMarkdown>) => {
    seen.content.push(props.content);
    return createElement(actual.ReportMarkdown, props);
  } };
});

describe("decision-first trading plan rendering", () => {
  let element: HTMLDivElement, root: Root;
  const plan = Array.from({ length: 60 }, (_, index) => `## Fictional scenario ${index}\n\n| Condition | Next action |\n| --- | --- |\n| Confirmed | Review original source |\n`).join("\n");
  const task: AnalysisTask = { ...createEmptyTask(defaultTaskDraft(), "owned-plan"), status: "completed", decision: "HOLD",
    reportSections: { final_trade_decision: "Owned final conclusion and risks.", trader_investment_plan: plan } };
  const render = (current = task, language: "en" | "zh" = "en") => act(async () => root.render(createElement(TaskDecisionReport, {
    task: current, status: current.status, language, onHistory: vi.fn(), onResearch: vi.fn(),
  })));
  const toggle = (open: boolean) => act(async () => {
    const details = element.querySelector("details")!;
    details.open = open; details.dispatchEvent(new Event("toggle"));
  });
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); seen.content = [];
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

  it.each(["en", "zh"] as const)("does not parse folded plan tables and renders the original content on demand (%s)", async language => {
    await render(task, language);
    expect(element.textContent).toContain("Owned final conclusion and risks.");
    expect(element.querySelector("summary")?.textContent).toBe(language === "zh" ? "交易计划" : "Trading plan");
    expect(element.querySelector("details")?.open).toBe(false);
    expect(seen.content).not.toContain(plan); expect(element.querySelectorAll("table")).toHaveLength(0);
    const summary = element.querySelector("summary")!; summary.focus();
    await toggle(true);
    expect(seen.content.filter(content => content === plan)).toHaveLength(1);
    expect(element.querySelectorAll("table")).toHaveLength(60);
    expect(document.activeElement).toBe(summary);
    await toggle(false);
    expect(element.querySelectorAll("table")).toHaveLength(0);
    expect(element.textContent).not.toContain("Fictional scenario");
    expect(document.activeElement).toBe(summary);
    await toggle(true);
    expect(element.querySelectorAll("table")).toHaveLength(60);
  });

  it("folds a changed plan or different task without parsing the replacement", async () => {
    await render(); await toggle(true); seen.content = [];
    const changed = { ...task, reportSections: { ...task.reportSections, trader_investment_plan: "Replacement fictional plan" } };
    await render(changed);
    expect(element.querySelector("details")?.open).toBe(false);
    expect(seen.content).not.toContain(changed.reportSections.trader_investment_plan);
    await render(); expect(element.querySelector("details")?.open).toBe(false);
    await toggle(true); seen.content = [];
    await render({ ...task, id: "another-plan" });
    expect(element.querySelector("details")?.open).toBe(false);
    expect(seen.content).not.toContain(plan);
  });

  it("keeps an already opened plan across unrelated updates and hides it when the run is incomplete", async () => {
    await render(); await toggle(true);
    await render({ ...task, stats: { ...task.stats, tokensIn: 42 } });
    expect(element.querySelector("details")?.open).toBe(true);
    await render({ ...task, status: "stopped" });
    expect(element.querySelector("details")).toBeNull();
    expect(element.textContent).not.toContain("Fictional scenario");
    await render(); expect(element.querySelector("details")?.open).toBe(false);
  });

  it("shows actual run metrics and opens original analyst research for a completed review", async () => {
    const reviewed: AnalysisTask = { ...task, decision: "REVIEW", evidenceValidation: { status: "invalid", reason: "unsafe_content" },
      stats: { ...task.stats, elapsedSeconds: 204.2, llmCalls: 17, toolCalls: 9 },
      reportSections: { ...task.reportSections, market_report: "Original fictional market research" } };
    await render(reviewed, "zh");
    expect(element.textContent).toContain("本轮耗时 03:24 · 模型调用 17 次 · 数据工具 9 次");
    expect(element.textContent).toContain("本版证据附件无法核对");
    expect(element.textContent).not.toContain("交易计划");
    expect(element.textContent).not.toContain("Original fictional market research");
    await toggle(true);
    expect(element.textContent).toContain("Original fictional market research");
    await render({ ...reviewed, reportSections: { ...reviewed.reportSections, market_report: "Updated original market research" } }, "zh");
    expect(element.querySelector("details")?.open).toBe(false);
    expect(element.textContent).not.toContain("Updated original market research");
  });
});
