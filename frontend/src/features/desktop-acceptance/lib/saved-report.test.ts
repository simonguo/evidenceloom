import { webcrypto } from "node:crypto";
import { act, createElement, lazy, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/tasks/detail/page";
import { defaultGlobalSettings } from "@/lib/analysis";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { inspectSavedReport } from "./driver";
import { DriverFault } from "./api";

const center = vi.hoisted(() => vi.fn());
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: center }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: "saved-fixture" }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));

/** Actual page and report controls, simulated geometry; native rendering is checked separately. */
describe("desktop acceptance reads the current saved-report interface", () => {
  let root: Root, container: HTMLElement;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("crypto", webcrypto);
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (this: HTMLElement) {
      for (let parent = this.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement && !parent.open && !parent.querySelector(":scope > summary")?.contains(this)) return [] as unknown as DOMRectList;
      }
      return [{ width: 100, height: 20 }] as unknown as DOMRectList;
    });
    const nativeClick = HTMLElement.prototype.click;
    vi.spyOn(HTMLElement.prototype, "click").mockImplementation(function (this: HTMLElement) { act(() => nativeClick.call(this)); });
    container = document.createElement("main"); document.body.append(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  async function wait<T>(read: () => Promise<T | null> | T | null): Promise<T> {
    let value: T | null = null;
    await vi.waitFor(async () => { await act(async () => {}); value = await read(); expect(value).not.toBeNull(); });
    return value!;
  }
  it.each(["zh", "en"] as const)("opens history and checks saved metrics in %s without using live task metrics", async (language) => {
    const task = createFictionalDemoTask(language);
    task.id = "saved-fixture";
    task.reportVersions[0].reportSections = { market_report: "Fictional saved research for isolated WebView acceptance." };
    task.reportVersions[0].stats = { llmCalls: 0, toolCalls: 0, tokensIn: 0, tokensOut: 0, elapsedSeconds: 1 };
    task.stats = { llmCalls: 999, toolCalls: 999, tokensIn: 999, tokensOut: 999, elapsedSeconds: 999 };
    center.mockImplementation(() => ({ getTask: () => task, getTaskIdentity: () => task.id, getTaskDisplayStatus: () => task.status,
      settings: { ...defaultGlobalSettings(), systemLanguage: language }, hydrated: true, setActiveTaskId: vi.fn(), getQueuePosition: () => null }));
    await act(async () => root.render(createElement(Page)));
    expect(container.querySelector("#report-version-select")).toBeNull();
    const inspected = await inspectSavedReport(task.reportVersions[0], language, wait);
    expect(container.querySelector<HTMLDetailsElement>("#selected-report-body")?.open).toBe(true);
    expect(container.querySelector<HTMLDetailsElement>("#selected-report-evidence")?.open).toBe(true);
    expect(container.querySelector("#selected-report-body")?.textContent).not.toContain(language === "zh" ? "版本与运行配置" : "Version and run metadata");
    expect(inspected.text).toContain(task.reportVersions[0].id);
    expect(inspected.metrics.map(([, value]) => value)).toEqual(["0", "0", "0↑ 0↓", "00:01"]);
    const changed = { ...task.reportVersions[0], stats: task.stats };
    await expect(inspectSavedReport(changed, language, wait)).rejects.toThrow(DriverFault);
  });
});
