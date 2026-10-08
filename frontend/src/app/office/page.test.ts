import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { defaultGlobalSettings } from "@/lib/analysis";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";

const control = vi.hoisted(() => ({ center: vi.fn(), mounts: vi.fn(), releases: vi.fn() }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("next/dynamic", () => ({ default: () => ({ onSelect, paused, selected }: { onSelect: (agent: string) => void; paused: boolean; selected: string }) => {
  useEffect(() => { control.mounts(); return () => { control.releases(); }; }, []);
  return createElement("button", { "data-paused": paused, "data-selected": selected, onClick: () => onSelect("Market Analyst") }, "Open market desk");
} }));
vi.mock("@/components/task-center/components/AgentProcessDrawer", () => ({ AgentProcessDrawer: ({ task, onClose }: { task: AnalysisTask; onClose: () => void }) => createElement("div", { role: "dialog" }, `Research for ${task.ticker}`, createElement("button", { onClick: onClose }, "Close research")) }));

function makeTask(id: string, status: AnalysisTask["status"]): AnalysisTask {
  return { ...createFictionalDemoTask("en"), id, ticker: `FICT-${id}`, createdAt: `2026-01-09T0${id === "A" ? "8" : "9"}:00:00Z`, status,
    agentStatuses: { "Market Analyst": status === "running" ? "in_progress" : "completed" } };
}

describe("office preserves the research being read", () => {
  let element: HTMLDivElement, root: Root, tasks: AnalysisTask[], hydrated: boolean;
  let display: Map<string, TaskDisplayStatus>, identities: Map<string, object>;
  const render = async () => act(async () => root.render(createElement(Page)));
  const choose = async (id: string) => act(async () => { const select = element.querySelector("select")!; select.value = id; select.dispatchEvent(new Event("change", { bubbles: true })); });
  const selected = () => element.querySelector("select")?.value;
  const openRole = async () => act(async () => [...element.querySelectorAll("button")].find(button => button.textContent === "Open market desk")!.click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); hydrated = true; display = new Map(); identities = new Map([["A", {}], ["B", {}]]); control.mounts.mockClear(); control.releases.mockClear();
    tasks = [makeTask("B", "queued"), makeTask("A", "running")];
    const settings = { ...defaultGlobalSettings(), systemLanguage: "en" as const };
    control.center.mockImplementation(() => ({ settings, sortedTasks: tasks, hydrated,
      getTaskIdentity: (task: AnalysisTask) => identities.get(task.id), getTask: (id: string) => tasks.find(task => task.id === id), getTaskDisplayStatus: (task: AnalysisTask) => display.get(task.id) ?? task.status }));
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

  it("keeps the completed task and open role report when the next queued task starts", async () => {
    await render(); expect(selected()).toBe("A"); await openRole();
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain("Research for FICT-A");
    tasks = [makeTask("B", "running"), makeTask("A", "completed")]; await render();
    expect(selected()).toBe("A");
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain("Research for FICT-A");
    expect(element.querySelector('a[href*="/tasks/detail"]')?.getAttribute("href")).toContain("A");
  });

  it("retains manual choice through reordering, new tasks and active-task completion", async () => {
    await render(); await choose("B");
    tasks = [makeTask("C", "running"), makeTask("A", "completed"), makeTask("B", "completed")]; await render();
    expect(selected()).toBe("B");
    await choose("C"); expect(selected()).toBe("C");
  });

  it("chooses an available task after removal and closes the removed task's report", async () => {
    await render(); await openRole(); tasks = [makeTask("B", "running")]; await render();
    expect(selected()).toBe("B"); expect(element.querySelector('[role="dialog"]')).toBeNull();
    tasks = []; await render(); expect(element.textContent).toContain("Start your first research"); expect(element.querySelector("select")).toBeNull();
  });

  it("reuses the scene on explicit task switches but closes the previous role report", async () => {
    await render(); await openRole();
    expect(control.mounts).toHaveBeenCalledOnce();
    await choose("B");
    expect(selected()).toBe("B"); expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(control.mounts).toHaveBeenCalledOnce(); expect(control.releases).not.toHaveBeenCalled();
    expect([...element.querySelectorAll("button")].find(button => button.textContent === "Follow progress")?.getAttribute("aria-pressed")).toBe("true");
    await choose("A"); expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it("retains list and motion choices across tasks", async () => {
    const click = async (label: string) => act(async () => [...element.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === label)!.click());
    await render(); await click("Pause motion"); await choose("B");
    expect(element.querySelector('[data-paused]')?.getAttribute("data-paused")).toBe("true");
    await click("List only"); await choose("A"); expect(element.querySelector('[data-paused]')).toBeNull();
    await click("Show 3D"); expect(element.querySelector('[data-paused]')?.getAttribute("data-paused")).toBe("true");
  });

  it("resets role reading when the task is recreated with the same visible metadata", async () => {
    await render(); await openRole(); identities.set("A", {}); await render();
    expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(control.mounts).toHaveBeenCalledOnce();
  });

  it("waits for hydration before fixing the initial selection", async () => {
    hydrated = false; tasks = [makeTask("B", "completed")]; await render(); expect(element.querySelector("select")).toBeNull();
    hydrated = true; tasks = [makeTask("B", "completed"), makeTask("A", "running")]; await render(); expect(selected()).toBe("A");
  });

  it.each(["starting", "stopping", "result_pending", "cleanup_failed"] as const)("initially selects the task requiring attention in %s", async state => {
    tasks = [makeTask("B", "completed"), makeTask("A", "stopped")]; display.set("A", state);
    await render(); expect(selected()).toBe("A");
  });

  it("distinguishes same-symbol reports by their current status", async () => {
    tasks = tasks.map(task => ({ ...task, ticker: "FICT" })); await render();
    const labels = [...element.querySelectorAll("option")].map(option => option.textContent);
    expect(labels[0]).toContain("Queued"); expect(labels[1]).toContain("Running");
  });
});
