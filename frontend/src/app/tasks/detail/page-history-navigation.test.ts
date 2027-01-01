import { act, createElement, lazy, useLayoutEffect, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { installNativeDialogDouble } from "@/components/task-center/test-support/native-dialog";
import { defaultGlobalSettings } from "@/lib/analysis";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { loadReportHistory } from "@/features/report-export/lib/report-history-loader";

const control = vi.hoisted(() => ({ taskId: "history-a", versionId: "", center: vi.fn(), saveTextExport: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: control.taskId, version: control.versionId }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/features/research-office/components/OfficeScene", () => ({ OfficeScene: () => null }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/lib/runtime", () => ({ getRuntimeAdapter: () => ({ saveTextExport: control.saveTextExport }) }));

describe("saved report navigation context", () => {
  let container: HTMLDivElement, root: Root, native: ReturnType<typeof installNativeDialogDouble>;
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
    native = installNativeDialogDouble();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    control.taskId = "history-a"; control.versionId = ""; frames.length = 0;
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
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); native.restore(); vi.unstubAllGlobals(); });

  it("opens an exact archive link on the first frame and never substitutes another report if it is missing", async () => {
    control.versionId = "a-1";
    await render();
    expect(select().value).toBe("a-1");
    expect(container.textContent).toContain("FROZEN-a-1");
    expect(frames.join("")).not.toContain("FROZEN-a-2");
    control.versionId = "a-2";
    await render();
    expect(select().value).toBe("a-2");
    control.versionId = "missing";
    await render();
    expect(select()).toBeNull();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("unavailable");
    expect(container.textContent).not.toContain("FROZEN");
  });

  it("returns to the same selected report after returning to research and exports that version", async () => {
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container.textContent).toContain("FROZEN-a-1");
    await click("Research"); await history();
    expect(select().value).toBe("a-1");
    expect(container.textContent).toContain("FROZEN-a-1");
    const button = [...container.querySelectorAll("button")].find(button => button.textContent === "Report JSON")!;
    await act(async () => {
      button.click();
      await vi.waitFor(() => expect(control.saveTextExport).toHaveBeenCalledOnce());
    });
    expect(JSON.parse(control.saveTextExport.mock.calls[0][0].content).report.id).toBe("a-1");
  });

  it("opens the saved report named by an interrupted-run card instead of the previously selected history version", async () => {
    const task = { ...tasks[0], status: "stopped" as const };
    visible.set(task.id, task); identities.set(task, {});
    await render(); await history();
    await act(async () => { select().value = "a-1"; select().dispatchEvent(new Event("change", { bubbles: true })); });
    await click("Research");
    await click("View saved report");
    await act(async () => { await vi.dynamicImportSettled(); });
    const drawer = document.querySelector("dialog[open]")!;
    expect(drawer.querySelector('[aria-label="Latest saved report"]')?.textContent).toContain("v2");
    expect(drawer.textContent).not.toContain("FROZEN-a-2");
    await act(async () => [...drawer.querySelectorAll("button")].find(button => button.textContent?.trim() === "Read this report")!.click());
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(select().value).toBe("a-2");
    expect(container.textContent).toContain("FROZEN-a-2");
    expect(container.textContent).not.toContain("FROZEN-a-1");
    expect(document.activeElement).toBe(container.querySelector("#report-history"));
    expect(control.saveTextExport).not.toHaveBeenCalled();
  });

  it("restores opened research and full reasoning across task views without retaining hidden report DOM", async () => {
    const task = { ...tasks[0], reportVersions: tasks[0].reportVersions.map(version => ({ ...version, reportSections: {
      final_trade_decision: `**Executive Summary**: Wait for confirmation.\n\n**Investment Thesis**: ${"Detailed reasoning. ".repeat(100)} END-OF-SAVED-REASONING`,
      market_report: `SAVED-MARKET-${version.id}`, news_report: "UNOPENED-NEWS",
    } })) };
    visible.set(task.id, task); identities.set(task, {});
    const original = JSON.stringify(task);
    const disclosure = (label: string) => [...container.querySelectorAll("details")].find(node => node.querySelector(":scope > summary")?.textContent === label)!;
    const expand = (label: string) => act(async () => { const node = disclosure(label); node.open = true; node.dispatchEvent(new Event("toggle")); });
    await render(); await history();
    await expand("Read full analysis"); await expand("Market Analysis"); await click("Read full reasoning and risks");
    const originalBody = container.querySelector("#selected-report-body")!;
    expect(container.textContent).toContain("END-OF-SAVED-REASONING");
    await click("Research");
    expect(originalBody.isConnected).toBe(false);
    expect(container.querySelector("#selected-report-body")).toBeNull();
    expect(container.textContent).not.toContain("SAVED-MARKET-a-2");
    expect(container.textContent).not.toContain("END-OF-SAVED-REASONING");
    await history();
    expect(disclosure("Read full analysis").open).toBe(true);
    expect(disclosure("Market Analysis").open).toBe(true);
    expect(disclosure("News Analysis").open).toBe(false);
    expect(container.textContent).toContain("SAVED-MARKET-a-2");
    expect(container.textContent).toContain("END-OF-SAVED-REASONING");
    expect(container.textContent).not.toContain("UNOPENED-NEWS");
    for (const id of ["a-1", "a-2"]) {
      await act(async () => { select().value = id; select().dispatchEvent(new Event("change", { bubbles: true })); });
      expect(disclosure("Read full analysis").open).toBe(false);
      expect(container.textContent).not.toContain("SAVED-MARKET-");
      expect(container.textContent).not.toContain("END-OF-SAVED-REASONING");
    }
    expect(JSON.stringify(task)).toBe(original);
  });

  it("clears reading preferences for a recreated task even when it reuses the same report objects", async () => {
    const task = { ...tasks[0], reportVersions: tasks[0].reportVersions.map(version => ({ ...version, reportSections: {
      final_trade_decision: "Saved conclusion", market_report: "Owned saved research",
    } })) };
    visible.set(task.id, task); identities.set(task, {});
    await render(); await history();
    const expand = container.querySelector<HTMLDetailsElement>('details:has(> summary.text-sky-300)')!;
    await act(async () => { expand.open = true; expand.dispatchEvent(new Event("toggle")); });
    expect(container.querySelector('[aria-label="Market Analysis"]')).not.toBeNull();
    await click("Research");
    const recreated = { ...task }; identities.set(recreated, {}); visible.set(task.id, recreated);
    await render(); await history();
    expect(container.querySelector('[aria-label="Market Analysis"]')).toBeNull();
    expect(container.querySelector<HTMLDetailsElement>('details:has(> summary.text-sky-300)')?.open).toBe(false);
  });

  it("starts a different task in its own research view on the first committed frame", async () => {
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
    await render(); await click("Research"); await history();
    expect(select().value).toBe("a-1");
    const removed = { ...updated, reportVersions: [newest] };
    identities.set(removed, identities.get(task)!); visible.set(task.id, removed);
    await render(); await click("Research"); await history();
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
