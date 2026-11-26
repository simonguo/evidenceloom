import { act, createElement, lazy, StrictMode, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";
import { createEmptyTask, defaultGlobalSettings, defaultTaskDraft } from "@/lib/analysis";
import type { OhlcvBar } from "@/lib/types";
import { useTaskChart } from "@/components/charts/useTaskChart";

const control = vi.hoisted(() => ({ center: vi.fn(), load: vi.fn(), taskId: "chart-a" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams({ id: control.taskId }) }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/features/research-office/components/OfficeScene", () => ({ OfficeScene: () => null }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("@/lib/runtime", () => ({ getRuntimeAdapter: () => ({ loadOhlcvChartData: control.load }) }));
vi.mock("@/components/charts/CandlestickChart", () => ({ CandlestickChart: ({ data }: { data: OhlcvBar[] }) => createElement("output", null, `Prices: ${data.map(bar => bar.close).join(",")}`) }));
const bars = (close: number): OhlcvBar[] => [{ time: "2026-01-09", open: close, high: close, low: close, close, volume: 100 }];
const deferred = () => {
  let resolve!: (data: OhlcvBar[]) => void, reject!: (error: Error) => void;
  const promise = new Promise<OhlcvBar[]>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

describe("price charts stay responsive across report tabs", () => {
  let element: HTMLDivElement, root: Root, settings: ReturnType<typeof defaultGlobalSettings>, identity: object;
  let task: ReturnType<typeof createEmptyTask>;
  const render = async () => act(async () => root.render(createElement(Page)));
  const button = (label: string) => [...element.querySelectorAll<HTMLButtonElement>("button")].find(node => node.textContent?.trim() === label)!;
  const click = async (label: string) => act(async () => button(label).click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers(); control.load.mockReset(); control.taskId = "chart-a"; identity = {};
    settings = { ...defaultGlobalSettings(), systemLanguage: "en" };
    task = createEmptyTask({ ...defaultTaskDraft(), ticker: "FICT" }, "chart-a");
    control.center.mockImplementation(() => ({ getTask: () => task, getTaskIdentity: () => identity,
      settings, hydrated: true, setActiveTaskId: vi.fn(), getQueuePosition: vi.fn() }));
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("starts on demand without the old 500 ms wait and reuses completed prices on return", async () => {
    control.load.mockResolvedValue(bars(42));
    await render(); expect(control.load).not.toHaveBeenCalled();
    await click("Candles");
    expect(control.load).toHaveBeenCalledExactlyOnceWith("FICT", task.analysisDate, settings);
    expect(element.textContent).toContain("Prices: 42");
    await click("Research"); await click("Candles");
    expect(control.load).toHaveBeenCalledOnce(); expect(element.textContent).toContain("Prices: 42");
  });

  it("reuses a pending request while switching tabs and retains a result received off-tab", async () => {
    const pending = deferred(); control.load.mockReturnValue(pending.promise);
    await render(); await click("Candles"); await click("Research"); await click("Candles");
    expect(control.load).toHaveBeenCalledOnce(); expect(element.textContent).toContain("Loading price data");
    await click("Research"); await act(async () => pending.resolve(bars(45))); await click("Candles");
    expect(control.load).toHaveBeenCalledOnce(); expect(element.textContent).toContain("Prices: 45");
  });

  it("keeps the last prices during refresh, explains failure, and retries explicitly", async () => {
    control.load.mockResolvedValueOnce(bars(42)); await render(); await click("Candles");
    const refresh = deferred(); control.load.mockReturnValueOnce(refresh.promise);
    await click("Refresh prices"); expect(element.textContent).toContain("Prices: 42");
    expect(button("Loading…").disabled).toBe(true);
    await act(async () => refresh.reject(new Error("Source unavailable")));
    expect(element.querySelector('[role="alert"]')?.textContent).toContain("showing previously loaded prices");
    expect(element.textContent).toContain("Prices: 42");
    control.load.mockResolvedValueOnce(bars(46)); await click("Retry");
    expect(element.textContent).toContain("Prices: 46"); expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(control.load).toHaveBeenCalledTimes(3);
  });

  it("does not turn empty prices into a permanent loading state", async () => {
    control.load.mockResolvedValue([]); await render(); await click("Candles");
    expect(element.textContent).toContain("No price data is available"); expect(button("Refresh prices").disabled).toBe(false);
    await click("Research"); await click("Candles"); expect(control.load).toHaveBeenCalledOnce();
  });

  it("keeps an initial failure visible on return and retries only when requested", async () => {
    control.load.mockRejectedValueOnce(new Error("Source unavailable"));
    await render(); await click("Candles");
    expect(element.querySelector('[role="alert"]')?.textContent).toContain("Source unavailable");
    await click("Research"); await click("Candles"); expect(control.load).toHaveBeenCalledOnce();
    control.load.mockResolvedValueOnce(bars(43)); await click("Retry");
    expect(element.textContent).toContain("Prices: 43");
  });

  it("removes cached prices immediately when the selected symbol changes", async () => {
    control.load.mockResolvedValueOnce(bars(42)); await render(); await click("Candles");
    const pending = deferred(); control.load.mockReturnValueOnce(pending.promise);
    task = { ...task, ticker: "OTHER" }; await render();
    expect(element.textContent).not.toContain("Prices: 42"); expect(element.textContent).toContain("Loading price data");
    await act(async () => pending.resolve(bars(88))); expect(element.textContent).toContain("Prices: 88");
  });

  it.each(["settings", "identity", "date", "symbol"])("drops old prices and late replies when %s changes", async kind => {
    const old = deferred(), current = deferred(); control.load.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    await render(); await click("Candles");
    if (kind === "settings") settings = { ...settings, systemLanguage: "zh" };
    if (kind === "identity") identity = {};
    if (kind === "date") task = { ...task, analysisDate: "2026-01-10" };
    if (kind === "symbol") task = { ...task, ticker: "OTHER" };
    await render(); expect(control.load).toHaveBeenCalledTimes(2);
    await act(async () => current.resolve(bars(88))); expect(element.textContent).toContain("Prices: 88");
    await act(async () => old.resolve(bars(42))); expect(element.textContent).not.toContain("Prices: 42");
  });

  it("does not duplicate an initial request under Strict Mode", async () => {
    const pending = deferred(); control.load.mockReturnValue(pending.promise);
    function Probe() { const chart = useTaskChart({ enabled: true, symbol: "FICT", date: task.analysisDate, settings, identity }); return createElement("output", null, chart.phase); }
    await act(async () => root.render(createElement(StrictMode, null, createElement(Probe))));
    expect(control.load).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(bars(42))); expect(element.textContent).toBe("ready");
  });
});
