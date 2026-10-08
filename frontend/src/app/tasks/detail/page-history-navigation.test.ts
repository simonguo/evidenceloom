import { act, createElement, lazy, useLayoutEffect, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { defaultGlobalSettings } from "@/lib/analysis";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { loadReportHistory } from "@/features/report-export/lib/report-history-loader";

const control = vi.hoisted(() => ({ taskId: "history-a", center: vi.fn(), saveTextExport: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: control.taskId }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/lib/runtime", () => ({ getRuntimeAdapter: () => ({ saveTextExport: control.saveTextExport }) }));

describe("saved report navigation context", () => {
  let container: HTMLDivElement, root: Root;
  const tasks = ["a", "b"].map(name => {
    const task = createFictionalDemoTask("en");
    return { ...task, id: `history-${name}`, ticker: `FICT-${name}`, reportVersions: [1, 2].map(versionNumber => ({
      ...task.reportVersions[0], id: `${name}-${versionNumber}`, versionNumber,
      reportSections: { final_trade_decision: `FROZEN-${name}-${versionNumber}` },
    })) };
  });
  const frames: string[] = [];
  const visible = new Map<string, typeof tasks[number]>();
  const identities = new WeakMap<object, object>();
  function Screen() { useLayoutEffect(() => { frames.push(container.textContent ?? ""); }); return createElement(Page); }
  const render = () => act(async () => root.render(createElement(Screen)));
  const click = (label: string) => act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.trim() === label)!.click());
  const select = () => container.querySelector<HTMLSelectElement>("#report-version-select")!;
  async function history() {
    await click("Report history");
    await vi.waitFor(async () => { await act(async () => {}); expect(select()).not.toBeNull(); });
  }
  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    control.taskId = "history-a"; frames.length = 0;
    control.saveTextExport.mockReset().mockResolvedValue({ status: "saved" });
    visible.clear();
    tasks.forEach(task => { visible.set(task.id, task); identities.set(task, {}); });
    const setActiveTaskId = vi.fn();
    control.center.mockImplementation(() => ({
      getTask: (id: string) => visible.get(id), getTaskIdentity: (task: object) => identities.get(task),
      settings: { ...defaultGlobalSettings(), systemLanguage: "en" }, hydrated: true,
      setActiveTaskId, getQueuePosition: vi.fn(), queueTask: vi.fn(),
    }));
    container = document.createElement("div"); document.body.append(container); root = createRoot(container);
    await act(async () => { await loadReportHistory(); });
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

  it("returns to the same selected report after reading the decision and exports that version", async () => {
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container.textContent).toContain("FROZEN-a-1");
    await click("Decision"); await history();
    expect(select().value).toBe("a-1");
    expect(container.textContent).toContain("FROZEN-a-1");
    const button = [...container.querySelectorAll("button")].find(button => button.textContent === "Report JSON")!;
    await act(async () => {
      button.click();
      await vi.waitFor(() => expect(control.saveTextExport).toHaveBeenCalledOnce());
    });
    expect(JSON.parse(control.saveTextExport.mock.calls[0][0].content).report.id).toBe("a-1");
  });

  it("starts a different task in its own decision view on the first committed frame", async () => {
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="More task actions"]')!.click());
    frames.length = 0; control.taskId = "history-b";
    await render();
    expect(frames[0]).toContain("Investment conclusion");
    expect(frames[0]).not.toContain("FROZEN-");
    expect(frames[0]).not.toContain("Technical details");
    await history();
    expect(select().value).toBe("b-2");
    expect(container.textContent).toContain("FROZEN-b-2");
  });

  it("keeps the selected report when a newer version arrives, and falls back if that selection is removed", async () => {
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    const task = tasks[0];
    const newest = { ...task.reportVersions[1], id: "a-3", versionNumber: 3, reportSections: { final_trade_decision: "FROZEN-a-3" } };
    const updated = { ...task, reportVersions: [...task.reportVersions, newest] };
    identities.set(updated, identities.get(task)!); visible.set(task.id, updated);
    await render(); await click("Decision"); await history();
    expect(select().value).toBe("a-1");
    const removed = { ...updated, reportVersions: [newest] };
    identities.set(removed, identities.get(task)!); visible.set(task.id, removed);
    await render(); await click("Decision"); await history();
    expect(select().value).toBe("a-3");
    expect(container.textContent).toContain("FROZEN-a-3");
  });

  it("does not carry a report selection into a recreated task with the same ID", async () => {
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    const recreated = { ...tasks[0] };
    identities.set(recreated, {}); visible.set(recreated.id, recreated);
    await render();
    expect(select().value).toBe("a-2");
    expect(container.textContent).toContain("FROZEN-a-2");
    expect(container.textContent).not.toContain("FROZEN-a-1");
  });
});
