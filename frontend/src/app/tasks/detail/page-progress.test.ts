import { act, createElement, lazy } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { LiveAnalysisProgress } from "./LiveAnalysisProgress";
import { createEmptyTask, defaultGlobalSettings, defaultTaskDraft } from "@/lib/analysis";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { installNativeDialogDouble } from "@/components/task-center/test-support/native-dialog";

const control = vi.hoisted(() => ({ center: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: "owned-progress" }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<never>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/features/research-office/lib/office-scene", () => ({ createOfficeScene: (_: unknown, seats: { agent: string }[]) => ({
  update() {}, resize: () => seats.map(seat => ({ agent: seat.agent, top: 50, left: 50 })), render() {}, dispose() {},
}) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/features/report-export", () => ({ ReportVersionsPanel: () => null }));
vi.mock("@/features/source-identity/components/IdentityInspector", () => ({ IdentityInspector: () => null }));
vi.mock("@/features/research-readiness/components/ReadinessInspector", () => ({ ReadinessInspector: () => null }));
vi.mock("@/features/memory/components/MemoryInspector", () => ({ MemoryInspector: () => null }));
vi.mock("@/features/output-quality/components/OutputQualityPanel", () => ({ OutputQualityPanel: () => null }));
vi.mock("@/features/evidence/components/EvidenceInspector", () => ({ EvidenceInspector: () => null }));

describe("task detail shows confirmed agent activity", () => {
  let container: HTMLDivElement, root: Root, displayStatus: TaskDisplayStatus, native: ReturnType<typeof installNativeDialogDouble>;
  const task = {
    ...createEmptyTask({ ...defaultTaskDraft(), ticker: "FICT", instrumentName: "Fictional progress fixture", analysisDate: "2026-08-01" }, "owned-progress"),
    status: "stopped" as const,
    agentStatuses: { "News Analyst": "in_progress" as const, "Fundamentals Analyst": "completed" as const },
    reportSections: { fundamentals_report: "Confirmed fictional report" },
    logs: [{ id: "owned-progress-log", type: "message", message: "Previously confirmed fictional news progress", timestamp: "12:00:00", agent: "News Analyst" }],
  };
  const newsCard = () => container.querySelector<HTMLButtonElement>('button[aria-label^="3. 新闻分析师"]');
  const progress = () => container.querySelector<HTMLElement>('[aria-label="分析进度"]');
  async function render() {
    await act(async () => root.render(createElement(Page)));
    await vi.waitFor(async () => { await act(async () => {}); expect(newsCard()).not.toBeNull(); });
  }
  beforeEach(() => {
    native = installNativeDialogDouble();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); displayStatus = "result_pending";
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(580);
    control.center.mockReturnValue({ getTask: () => task, getTaskIdentity: () => task.id, getTaskDisplayStatus: () => displayStatus, settings: { ...defaultGlobalSettings(), systemLanguage: "zh" },
      hydrated: true, queueTask: vi.fn(), cancelQueuedTask: vi.fn(), getQueuePosition: vi.fn(), stopRunningTask: vi.fn(),
      setActiveTaskId: vi.fn(), saveEvaluationReviews: vi.fn(), saveNumericReviews: vi.fn() });
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); native.restore(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("marks a stale working snapshot as sync pending and keeps its saved process available", async () => {
    await render();
    expect(progress()).toBeNull();
    expect(container.textContent).toContain("待确认结果"); expect(container.textContent).toContain("以下为上次确认的状态");
    expect(newsCard()?.textContent).toContain("待同步"); expect(newsCard()?.textContent).not.toContain("工作中");
    expect(container.textContent).toContain("已交付");
    await act(async () => newsCard()!.click());
    expect(document.body.textContent).toContain("上次确认的进度");
    expect(document.body.textContent).not.toContain("实时事件");
    expect(task.agentStatuses["News Analyst"]).toBe("in_progress");
  });

  it("shows working only while native execution is running even when SQL normalizes the stored task to stopped", async () => {
    displayStatus = "running"; await render();
    expect(container.textContent).not.toContain("以下为上次确认的状态");
    expect(newsCard()?.textContent).toContain("工作中");
    expect(newsCard()?.getAttribute("data-working")).toBe("true");
    expect(progress()?.textContent).toContain("新闻分析师正在工作");
    displayStatus = "stopped"; await render();
    expect(progress()).toBeNull();
    expect(newsCard()?.textContent).toContain("已中断");
    expect(newsCard()?.getAttribute("data-working")).toBe("false");
  });

  it("separates startup, parallel work, handoff and finalization without guessing the next role", async () => {
    displayStatus = "starting";
    await render();
    const phase = () => progress()?.querySelector('[aria-current="step"]')?.textContent;
    expect(phase()).toBe("准备");
    expect(progress()?.textContent).toContain("正在启动分析");
    expect(progress()?.textContent).not.toContain("新闻分析师");
    expect(progress()?.querySelector('[data-done="true"]')).toBeNull();

    displayStatus = "running";
    const update = async (agentStatuses: AnalysisTask["agentStatuses"]) => {
      control.center.mockReturnValue({ ...control.center(), getTask: () => ({ ...task, agentStatuses }) });
      await render();
    };
    await update({});
    expect(progress()?.textContent).toContain("正在准备研究环境");
    await update({ "Market Analyst": "pending", "News Analyst": "pending" });
    expect(phase()).toBe("准备");
    expect(progress()?.textContent).toContain("等待首条分析进展");
    await update({ "Market Analyst": "in_progress", "News Analyst": "in_progress" });
    expect(phase()).toBe("数据分析");
    expect(progress()?.textContent).toContain("市场分析师、新闻分析师");
    expect(progress()?.textContent).not.toContain(task.logs[0].message);
    await update({ "Market Analyst": "completed", "News Analyst": "pending" });
    expect(phase()).toBeUndefined();
    expect(progress()?.textContent).toContain("等待下一步分析");
    expect(progress()?.querySelectorAll('[data-done="true"]')).toHaveLength(1);

    // An input check can send the task directly to the portfolio manager.
    const snapshot = { "News Analyst": "completed", "Trader": "pending" } as const;
    await update({ ...snapshot, "Portfolio Manager": "in_progress" });
    expect(phase()).toBe("组合决策");
    expect(progress()?.querySelectorAll('[data-done="true"]')).toHaveLength(2);
    await update({ ...snapshot, "Portfolio Manager": "completed" });
    expect(progress()?.textContent).toContain("正在汇总研究结果");
    displayStatus = "completed";
    await render();
    expect(progress()).toBeNull();
    expect(container.querySelector('[aria-label="投资结论"]')).not.toBeNull();
  });

  it("opens run details directly and resumes the current role on return", async () => {
    displayStatus = "running";
    await render();
    await act(async () => progress()!.querySelector("button")!.click());
    expect(progress()).toBeNull();
    expect(document.activeElement).toBe(container.querySelector("#task-technical-heading"));
    await act(async () => container.querySelector<HTMLButtonElement>("#task-technical-heading + button")!.click());
    expect(progress()?.textContent).toContain("新闻分析师正在工作");
  });

  it("tracks time since the last update without advancing stages, polling in the background or announcing every tick", async () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const draw = () => act(async () => root.render(createElement(LiveAnalysisProgress, {
      task: { ...task, updatedAt: new Date().toISOString() }, language: "en", starting: false, onDetails: vi.fn(),
    })));
    await draw();
    const activity = container.querySelector('[aria-live="polite"]')!;
    expect(activity.textContent).toContain("News Analyst is working");
    const first = activity.textContent;
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(container.textContent).toContain("Updated 4s ago");
    hidden.mockReturnValue(true);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { vi.advanceTimersByTime(57000); });
    hidden.mockReturnValue(false);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(container.textContent).toContain("No update for 01:01");
    expect(activity.textContent).toBe(first);
    expect(container.querySelector('[aria-current="step"]')?.textContent).toBe("Analysis");
    await draw();
    expect(container.textContent).toContain("Just updated");
    await act(async () => root.render(null));
    expect(vi.getTimerCount()).toBe(0);
  });
});
