import { act, createElement, lazy, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { createEmptyTask, defaultGlobalSettings, defaultTaskDraft } from "@/lib/analysis";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";

const control = vi.hoisted(() => ({ center: vi.fn(), history: vi.fn(), details: vi.fn(), pendingHistory: null as Promise<void> | null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: "owned-decision" }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/features/report-export/components/ReportVersionsPanel", () => ({ ReportVersionsPanel: () => { control.history(); if (control.pendingHistory) throw control.pendingHistory; return createElement("p", null, "Owned saved report history"); } }));
vi.mock("@/components/task-center/components/TaskRunDetails", () => ({ TaskRunDetails: () => { control.details(); return createElement("p", null, "Owned run details"); } }));

describe("decision-first task report", () => {
  let element: HTMLDivElement, root: Root, status: TaskDisplayStatus, saved: boolean;
  const task = { ...createEmptyTask({ ...defaultTaskDraft(), ticker: "FICT" }, "owned-decision"), status: "completed" as const, decision: "BUY", reportSections: { final_trade_decision: "## 决策依据\n\n虚构的决策依据与风险。", market_report: "独立的市场研究。" } };
  const click = async (label: string) => act(async () => [...element.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent?.trim() === label)!.click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); status = "completed"; saved = false; control.pendingHistory = null; control.history.mockClear(); control.details.mockClear();
    task.reportSections.final_trade_decision = "## 决策依据\n\n虚构的决策依据与风险。";
    task.analysts = defaultTaskDraft().analysts;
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
    expect(element.textContent).not.toContain("运行与核查"); expect(element.textContent).not.toContain("技术详情");
    await click("报告历史"); expect(control.history).toHaveBeenCalled(); expect(control.details).not.toHaveBeenCalled();
    expect(element.querySelector('[aria-label="决策理由与风险"]')).toBeNull();
    await act(async () => element.querySelector<HTMLButtonElement>('[aria-label="更多任务操作"]')!.click());
    await click("技术详情"); expect(control.details).toHaveBeenCalled();
    expect(document.activeElement).toBe(element.querySelector("#task-technical-heading"));
    expect(element.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("技术详情");
    expect(element.querySelector('[aria-label="更多任务操作"]')?.getAttribute("aria-expanded")).toBe("false");
    await click("返回决策"); expect(element.querySelector('[aria-label="决策理由与风险"]')?.textContent).toContain("虚构的决策依据与风险");
    expect(document.activeElement?.textContent).toBe("决策");
    expect([...element.querySelectorAll('[role="tab"]')].some(tab => tab.textContent === "技术详情")).toBe(false);
  });
  it("navigates to history with the keyboard without loading it before activation", async () => {
    await act(async () => root.render(createElement(Page)));
    const tabs = [...element.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    await act(async () => tabs[0].focus());
    for (let step = 0; step < 2; step++) {
      await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })));
    }
    expect(document.activeElement?.textContent).toBe("报告历史");
    expect(control.history).not.toHaveBeenCalled(); expect(control.details).not.toHaveBeenCalled();
    expect(element.querySelector('[aria-label="投资结论"]')).not.toBeNull();
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(control.history).toHaveBeenCalled();
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    const panel = document.getElementById(tabs[2].getAttribute("aria-controls")!)!;
    expect(panel.hidden).toBe(false); expect(panel.textContent).toContain("Owned saved report history");
    expect(element.querySelector('[aria-label="投资结论"]')).toBeNull();
  });
  it("dismisses the extra actions with Escape without loading technical details", async () => {
    await act(async () => root.render(createElement(Page)));
    const more = element.querySelector<HTMLButtonElement>('[aria-label="更多任务操作"]')!;
    await act(async () => more.click());
    const details = [...element.querySelectorAll("button")].find(button => button.textContent?.trim() === "技术详情")!;
    details.focus();
    await act(async () => details.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(more);
    expect(control.details).not.toHaveBeenCalled();
    expect(element.querySelector('[aria-label="投资结论"]')).not.toBeNull();
  });
  it("makes a technical-only conclusion's scope visible without opening research or technical panels", async () => {
    task.analysts = ["market"];
    await act(async () => root.render(createElement(Page)));
    const conclusion = element.querySelector('[aria-label="投资结论"]')!;
    expect(conclusion.textContent).toContain("研究范围：仅技术面");
    expect(conclusion.textContent).not.toContain("基本面");
    expect(control.history).not.toHaveBeenCalled(); expect(control.details).not.toHaveBeenCalled();
    task.analysts = ["market", "fundamentals", "news", "social"];
    await act(async () => root.render(createElement(Page)));
    expect(conclusion.textContent).toContain("研究范围：技术面 · 基本面 · 新闻 · 市场情绪");
    expect(conclusion.textContent).not.toContain("仅技术面");
  });
  it("presents REVIEW as no recommendation instead of an actionable hold", async () => {
    const center = control.center();
    control.center.mockReturnValue({ ...center, getTask: () => ({ ...task, decision: "REVIEW", reportSections: {
      final_trade_decision: "Rating: REVIEW\n\n## 暂不形成买卖建议\n\n历史行情不足。\n\n## 下一步\n\n补齐资料后重新分析。",
    } }) });
    await act(async () => root.render(createElement(Page)));
    expect(element.querySelector('[aria-label="投资结论"] h3')?.textContent).toBe("暂不判断");
    expect(element.querySelector('[aria-label="决策理由与风险"]')?.textContent).toContain("补齐资料后重新分析");
    expect(element.querySelector('[aria-label="决策理由与风险"]')?.textContent).not.toContain("Rating: REVIEW");
    expect(control.details).not.toHaveBeenCalled();
  });
  it("keeps the task and selected tab visible while a report panel loads", async () => {
    let release!: () => void;
    control.pendingHistory = new Promise<void>((resolve) => { release = resolve; });
    await act(async () => root.render(createElement(Page)));
    await click("报告历史");
    expect(element.querySelector("#report-history")?.textContent).toContain("正在加载报告");
    expect([...element.querySelectorAll("h2")].some((heading) => heading.textContent === "FICT")).toBe(true);
    const historyTab = () => [...element.querySelectorAll("button")].find(button => button.textContent === "报告历史")!;
    expect(historyTab().getAttribute("aria-selected")).toBe("true");
    await click("决策");
    expect(element.querySelector('[aria-label="投资结论"]')).not.toBeNull();
    await click("报告历史");
    await act(async () => { control.pendingHistory = null; release(); });
    expect(element.querySelector("#report-history")?.textContent).toContain("Owned saved report history");
    expect(historyTab().getAttribute("aria-selected")).toBe("true");
  });
  it("does not present retained output as a final conclusion while the run is stopped or unconfirmed", async () => {
    for (const [state, title] of [["stopped", "本次分析已停止"], ["result_pending", "分析结果待确认"], ["cleanup_failed", "结束状态待确认"]] as const) {
      status = state; await act(async () => root.render(createElement(Page)));
      expect(element.querySelector('[aria-label="投资结论"] h3')?.textContent).toBe(title);
      expect(element.querySelector('[aria-label="决策理由与风险"]')).toBeNull();
    }
    expect(task.decision).toBe("BUY"); expect(task.reportSections.final_trade_decision).toContain("虚构");
  });
  it("does not claim a complete conclusion from a rating alone when the final report is missing", async () => {
    task.reportSections.final_trade_decision = "";
    await act(async () => root.render(createElement(Page)));
    expect(element.querySelector('[aria-label="投资结论"] h3')?.textContent).toBe("未保存最终结论");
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
