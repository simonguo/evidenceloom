import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyTask, defaultGlobalSettings, defaultTaskDraft } from "@/lib/analysis";
import { NewTaskFlow } from "./NewTaskFlow";
import type { AnalysisTask } from "@/lib/types";

const control = vi.hoisted(() => ({ push: vi.fn(), center: vi.fn(), resolve: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: control.push }) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/lib/runtime", () => ({ getRuntimeAdapter: () => ({ resolveInstrument: control.resolve }) }));
describe("actual new-task demo navigation acknowledgement", () => {
  let element: HTMLDivElement, root: Root, unmounted: boolean, resolve: (task: AnalysisTask | undefined) => void;
  const create = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); control.push.mockReset(); create.mockReset().mockImplementation(() => new Promise<AnalysisTask | undefined>((done) => { resolve = done; }));
    control.center.mockReturnValue({ settings: { ...defaultGlobalSettings(), systemLanguage: "en" }, taskCreationState: "ready", runningTask: null, queuedTasks: [], createAndQueueTask: vi.fn(), createDemoTask: create });
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element); unmounted = false;
  });
  afterEach(async () => { if (!unmounted) await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });
  async function click() { await act(async () => root.render(createElement(NewTaskFlow))); const button = [...element.querySelectorAll("button")].find((item) => item.textContent?.toLowerCase().includes("fictional"))!; expect(button).toBeDefined(); await act(async () => { button.click(); button.click(); }); }
  it("uses one create action and navigates only after its confirmed task", async () => {
    await click(); expect(create).toHaveBeenCalledTimes(1); expect(control.push).not.toHaveBeenCalled();
    await act(async () => resolve(createEmptyTask(defaultTaskDraft(), "owned-demo"))); expect(control.push).toHaveBeenCalledExactlyOnceWith("/tasks/detail?id=owned-demo");
  });
  it("does not navigate for an unconfirmed creation", async () => { await click(); await act(async () => resolve(undefined)); expect(control.push).not.toHaveBeenCalled(); });
  it("does not navigate after unmount while creation is pending", async () => { await click(); await act(async () => root.unmount()); unmounted = true; await act(async () => resolve(createEmptyTask(defaultTaskDraft(), "owned-demo"))); expect(control.push).not.toHaveBeenCalled(); });
  it("lets the user choose another search result and submits that instrument", async () => {
    const primary = { ticker: "FICT", displayName: "Fictional One", assetType: "stock", quoteType: "EQUITY", exchange: "TEST", market: "", confidence: .94, reason: "Internal English explanation", matchKind: "provider_search" };
    control.resolve.mockResolvedValue({ ...primary, query: "fictional", alternatives: [{ ...primary, ticker: "SECOND", displayName: "Fictional Two", quoteType: "ETF" }] });
    const queue = vi.fn().mockResolvedValue({ errors: [] });
    control.center.mockReturnValue({ settings: { ...defaultGlobalSettings(), systemLanguage: "en" }, taskCreationState: "ready", runningTask: null, queuedTasks: [], createAndQueueTask: queue, createDemoTask: create });
    await act(async () => root.render(createElement(NewTaskFlow)));
    const input = element.querySelector<HTMLInputElement>("#instrument-query")!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "fictional"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(control.resolve).toHaveBeenCalledWith("fictional", expect.anything());
    expect(element.textContent).not.toContain("94%"); expect(element.textContent).not.toContain("Internal English explanation");
    const choice = [...element.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")].find(button => button.textContent?.includes("SECOND"))!;
    await act(async () => choice.click());
    expect(element.querySelector("h2")?.textContent).toBe("SECOND");
    expect(element.querySelector('button[aria-pressed="true"]')?.textContent).toContain("SECOND");
    await act(async () => { element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(queue).toHaveBeenCalledWith(expect.objectContaining({ ticker: "SECOND", instrumentName: "Fictional Two", analysts: ["market", "news"], outputLanguage: "English" }));
  });
  it("keeps the draft editable while loading and only submits on a fresh click after storage is ready", async () => {
    const queue = vi.fn().mockResolvedValue({ errors: [] });
    const render = async (taskCreationState: string, systemLanguage = "zh") => {
      control.center.mockReturnValue({ settings: { ...defaultGlobalSettings(), systemLanguage }, taskCreationState, runningTask: null, queuedTasks: [], createAndQueueTask: queue, createDemoTask: create });
      await act(async () => root.render(createElement(NewTaskFlow)));
    };
    control.resolve.mockResolvedValue({ ticker: "699999.SS", displayName: "测试标的", assetType: "stock", quoteType: "EQUITY", alternatives: [] });
    await render("loading");
    const demo = [...element.querySelectorAll("button")].find(button => button.textContent?.includes("示例报告"))!;
    expect(demo.disabled).toBe(true);
    const input = element.querySelector<HTMLInputElement>("#instrument-query")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "699999.SS");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const submit = async () => act(async () => { element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    await submit();
    const button = () => element.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    const output = element.querySelector<HTMLInputElement>('input[placeholder*="English"]')!;
    expect(output.value).toBe("中文");
    await render("loading", "en");
    expect(output.value).toBe("English");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(output, "French");
      output.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const date = element.querySelector<HTMLInputElement>('input[type="date"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(date, "2025-02-14");
      date.dispatchEvent(new Event("input", { bubbles: true }));
    });
    for (const state of ["loading", "blocked", "saving"]) {
      await render(state);
      expect(button().disabled).toBe(true);
      await submit();
    }
    await render("ready");
    expect(queue).not.toHaveBeenCalled();
    expect(button().disabled).toBe(false);
    await act(async () => { button().click(); button().click(); });
    expect(queue).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ ticker: "699999.SS", analysisDate: "2025-02-14", outputLanguage: "French" }));
  });
});
