import { act, createElement, lazy, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { createEmptyTask, defaultGlobalSettings, defaultTaskDraft } from "@/lib/analysis";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";

const control = vi.hoisted(() => ({ center: vi.fn(), history: vi.fn(), details: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: "owned-decision" }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/features/report-export/components/ReportVersionsPanel", () => ({ ReportVersionsPanel: () => { control.history(); return createElement("p", null, "Owned saved report history"); } }));
vi.mock("@/components/task-center/components/TaskRunDetails", () => ({ TaskRunDetails: () => { control.details(); return createElement("p", null, "Owned run details"); } }));

describe("decision-first task report", () => {
  let element: HTMLDivElement, root: Root, status: TaskDisplayStatus, saved: boolean;
  const task = { ...createEmptyTask({ ...defaultTaskDraft(), ticker: "FICT" }, "owned-decision"), status: "completed" as const, decision: "BUY", reportSections: { final_trade_decision: "## 决策依据\n\n虚构的决策依据与风险。", market_report: "独立的市场研究。" } };
  const click = async (label: string) => act(async () => [...element.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === label)!.click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); status = "completed"; saved = false; control.history.mockClear(); control.details.mockClear();
    task.reportSections.final_trade_decision = "## 决策依据\n\n虚构的决策依据与风险。";
    control.center.mockImplementation(() => ({ getTask: () => saved ? { ...task, reportVersions: createFictionalDemoTask("zh").reportVersions } : task, getTaskIdentity: () => task.id, getTaskDisplayStatus: () => status,
      settings: { ...defaultGlobalSettings(), systemLanguage: "zh" }, hydrated: true, setActiveTaskId: vi.fn(), getQueuePosition: vi.fn(), queueTask: vi.fn() }));
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });
  it("opens on the actual decision and reasoning without mounting history or technical inspectors", async () => {
    await act(async () => root.render(createElement(Page)));
    expect(element.querySelector('[aria-label="投资结论"]')?.textContent).toContain("买入");
    expect(element.querySelector('[aria-label="决策理由与风险"]')?.textContent).toContain("虚构的决策依据与风险");
    expect(control.history).not.toHaveBeenCalled(); expect(control.details).not.toHaveBeenCalled();
    expect(element.textContent).not.toContain("输出格式质量"); expect(element.textContent).not.toContain("不可变研究记忆");
    await click("报告历史"); expect(control.history).toHaveBeenCalled(); expect(control.details).not.toHaveBeenCalled();
    expect(element.querySelector('[aria-label="决策理由与风险"]')).toBeNull();
    await click("运行与核查"); expect(control.details).toHaveBeenCalled();
    await click("决策"); expect(element.querySelector('[aria-label="决策理由与风险"]')?.textContent).toContain("虚构的决策依据与风险");
  });
  it("does not present retained output as a final conclusion while the run is stopped or unconfirmed", async () => {
    for (const state of ["stopped", "result_pending", "cleanup_failed"] as const) {
      status = state; await act(async () => root.render(createElement(Page)));
      expect(element.querySelector('[aria-label="投资结论"]')?.textContent).toContain("本次尚未形成完整结论");
      expect(element.querySelector('[aria-label="决策理由与风险"]')).toBeNull();
    }
    expect(task.decision).toBe("BUY"); expect(task.reportSections.final_trade_decision).toContain("虚构");
  });
  it("does not claim a complete conclusion from a rating alone when the final report is missing", async () => {
    task.reportSections.final_trade_decision = "";
    await act(async () => root.render(createElement(Page)));
    expect(element.querySelector('[aria-label="投资结论"]')?.textContent).toContain("本次尚未形成完整结论");
    expect(element.querySelector('[aria-label="决策理由与风险"]')).toBeNull();
  });
  it("opens and focuses report history from the header after its dynamic panel mounts", async () => {
    saved = true; await act(async () => root.render(createElement(Page)));
    const link = element.querySelector<HTMLAnchorElement>('a[href="#report-history"]')!;
    expect(control.history).not.toHaveBeenCalled(); link.focus();
    await act(async () => link.click());
    const history = element.querySelector("#report-history")!;
    expect(history.textContent).toContain("Owned saved report history"); expect(document.activeElement).toBe(history);
    await click("决策"); expect(element.querySelector("#report-history")).toBeNull();
  });
});
