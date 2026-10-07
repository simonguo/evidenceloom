import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultGlobalSettings } from "@/lib/analysis";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { DeferredReportVersionsPanel } from "./DeferredReportVersionsPanel";
import type { ReportVersionsPanel } from "./ReportVersionsPanel";

const loader = vi.hoisted(() => ({ ready: vi.fn(), load: vi.fn() }));
vi.mock("../lib/report-history-loader", () => ({ readyReportHistory: loader.ready, loadReportHistory: loader.load }));
const Panel: typeof ReportVersionsPanel = ({ task }) => createElement("article", null, task.ticker);
const props = { task: createFictionalDemoTask("en"), settings: defaultGlobalSettings(), language: "en" as const };
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  loader.ready.mockReset(); loader.load.mockReset();
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

it("renders a preloaded panel without entering a loading placeholder", async () => {
  loader.ready.mockReturnValue(Panel);
  await act(async () => root.render(createElement(DeferredReportVersionsPanel, props)));
  expect(host.querySelector("article")?.textContent).toBe(props.task.ticker);
  expect(host.textContent).not.toContain("Loading"); expect(loader.load).not.toHaveBeenCalled();
});

it("keeps current task props when the module finishes loading after a task switch", async () => {
  let resolve!: (component: typeof Panel) => void;
  loader.load.mockReturnValue(new Promise<typeof Panel>(done => { resolve = done; }));
  await act(async () => root.render(createElement(DeferredReportVersionsPanel, props)));
  expect(host.textContent).toContain("Loading reports");
  await act(async () => root.render(createElement(DeferredReportVersionsPanel, { ...props, task: { ...props.task, ticker: "NEXT.TEST" } })));
  await act(async () => resolve(Panel));
  expect(host.querySelector("article")?.textContent).toBe("NEXT.TEST");
  expect(host.textContent).not.toContain(props.task.ticker); expect(loader.load).toHaveBeenCalledTimes(1);
});

it("shows a retry action if loading fails, then renders the recovered module", async () => {
  loader.load.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(Panel);
  await act(async () => root.render(createElement(DeferredReportVersionsPanel, props)));
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
  await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
  expect(host.querySelector("article")?.textContent).toBe(props.task.ticker);
  expect(host.querySelector('[role="alert"]')).toBeNull(); expect(loader.load).toHaveBeenCalledTimes(2);
});
