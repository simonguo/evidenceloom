import { act, createElement, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { task as fixtureTask } from "@/features/analysis-recovery/test-support/fixtures";
import type { AnalysisTask } from "@/lib/types";
import { taskDetailHref } from "../utils";
import { ResearchTaskTable } from "./ResearchTaskTable";
import { useTaskFilters } from "./useTaskFilters";

const center = vi.hoisted(() => ({ tasks: new Map<string, AnalysisTask>(), language: "en" as "en" | "zh" }));
vi.mock("../context", () => ({ useTaskCenter: () => ({
  settings: { systemLanguage: center.language }, getTask: (id: string) => center.tasks.get(id),
  getTaskDisplayStatus: (task: AnalysisTask) => task.status,
}) }));

describe("bounded workspace task pages", () => {
  let element: HTMLDivElement, root: Root, tasks: AnalysisTask[], filters: ReturnType<typeof useTaskFilters>;
  const status = vi.fn((task: AnalysisTask) => task.status), open = vi.fn(), prefetch = vi.fn();
  const frames: string[][] = [];
  const rows = () => [...element.querySelectorAll<HTMLTableRowElement>('tr[data-task-id]')];
  function Screen() {
    filters = useTaskFilters(tasks);
    useLayoutEffect(() => { frames.push(rows().map(row => row.dataset.taskId!)); });
    return createElement(ResearchTaskTable, { tasks: filters.filteredTasks, filterKey: filters.filterKey,
      language: center.language, status, getQueuePosition: () => null, onOpen: open, onPrefetch: prefetch });
  }
  const render = () => act(async () => root.render(createElement(Screen)));
  const button = (label: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  const click = (label: string) => act(async () => button(label).click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); center.language = "en";
    const base = fixtureTask();
    tasks = Array.from({ length: 1001 }, (_, index) => ({ ...base,
      id: `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      ticker: `FICT-${index}`, instrumentName: "Fictional instrument", status: "completed" as const,
      decision: index % 2 ? "BUY" : "HOLD",
      reportSections: { final_trade_decision: "Fictional completed conclusion." },
    }));
    center.tasks = new Map(tasks.map(task => [task.id, task])); frames.length = 0;
    status.mockClear(); open.mockClear(); prefetch.mockClear();
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

  it("renders only twenty task rows while keeping every matching task reachable", async () => {
    await render();
    expect(rows()).toHaveLength(20); expect(status).toHaveBeenCalledTimes(20);
    expect(element.textContent).toContain("Showing 1–20 of 1001");
    expect(button("First page").disabled).toBe(true); expect(button("Previous page").disabled).toBe(true);
    const region = element.querySelector<HTMLDivElement>('[role="region"]')!;
    const scroll = vi.fn(); region.scrollIntoView = scroll;
    await click("Next page");
    expect(rows().map(row => row.dataset.taskId)).toEqual(tasks.slice(20, 40).map(task => task.id));
    expect(document.activeElement).toBe(region); expect(scroll).toHaveBeenCalledWith({ block: "start" });
    await act(async () => { rows()[0].focus(); rows()[0].click(); });
    expect(open).toHaveBeenLastCalledWith(taskDetailHref(tasks[20].id));
    expect(prefetch).toHaveBeenLastCalledWith(taskDetailHref(tasks[20].id));
    await click("Last page"); expect(rows()).toHaveLength(1);
    expect(rows()[0].dataset.taskId).toBe(tasks[1000].id);
    expect(element.textContent).toContain("Showing 1001–1001 of 1001");
    expect(button("Next page").disabled).toBe(true); expect(button("Last page").disabled).toBe(true);
    await click("Previous page"); expect(rows()).toHaveLength(20);
    await click("First page"); expect(rows()[0].dataset.taskId).toBe(tasks[0].id);
  });

  it("searches and filters the whole library and resets the page before the next committed frame", async () => {
    await render(); await click("Last page"); frames.length = 0;
    await act(async () => filters.setDecisionFilter("buy"));
    expect(filters.filteredTasks).toHaveLength(500);
    expect(frames[0]).toEqual(tasks.filter(task => task.decision === "BUY").slice(0, 20).map(task => task.id));
    await click("Last page"); frames.length = 0;
    await act(async () => filters.setQuery("FICT-999"));
    expect(frames[0]).toEqual([tasks[999].id]);
    expect(element.querySelector("nav")).toBeNull();
    await act(async () => { filters.setDecisionFilter("all"); filters.setQuery(""); });
    expect(rows()[0].dataset.taskId).toBe(tasks[0].id);
  });

  it("keeps the page during progress updates and clamps it when tasks are removed", async () => {
    tasks = tasks.slice(0, 45); await render(); await click("Last page");
    const focused = button("Previous page"); focused.focus();
    tasks = tasks.map(task => ({ ...task, stats: { ...task.stats, llmCalls: 99 } }));
    await render(); expect(rows()[0].dataset.taskId).toBe(tasks[40].id);
    expect(document.activeElement).toBe(focused);
    tasks = tasks.slice(0, 21); frames.length = 0; await render();
    expect(frames[0]).toEqual([tasks[20].id]);
    tasks = [...tasks, ...Array.from(center.tasks.values()).slice(21, 45)]; await render();
    expect(rows()[0].dataset.taskId).toBe(tasks[20].id);
    tasks = []; await render(); expect(rows()).toHaveLength(0); expect(element.querySelector("nav")).toBeNull();
  });

  it("provides labelled Chinese controls and only one live page announcement", async () => {
    center.language = "zh"; await render();
    expect(element.querySelector('nav[aria-label="任务分页（顶部）"]')).not.toBeNull();
    expect(element.querySelector('nav[aria-label="任务分页（底部）"]')).not.toBeNull();
    expect(element.querySelectorAll('[role="status"]')).toHaveLength(1);
    await click("下一页"); expect(element.textContent).toContain("显示 21–40 条，共 1001 条");
    expect(element.querySelector('[role="status"]')?.textContent).toBe("第 2 / 51 页");
  });
});
