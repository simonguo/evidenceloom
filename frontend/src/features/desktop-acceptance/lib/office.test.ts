import { act, createElement, lazy, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/office/page";
import { defaultGlobalSettings } from "@/lib/analysis";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { inspectOffice } from "./office";
import { DriverFault } from "./api";

const control = vi.hoisted(() => ({ center: vi.fn(), lost: false, replace: false }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: control.center }));
vi.mock("next/dynamic", () => ({ default: (load: () => Promise<ComponentType>) => lazy(async () => ({ default: await load() })) }));
vi.mock("@/features/research-office/lib/office-scene", () => ({ createOfficeScene: (_: unknown, seats: { agent: string }[]) => ({
  update() {}, resize: () => seats.map(seat => ({ agent: seat.agent, top: 50, left: 50 })), render() {}, dispose() {},
}) }));

describe("native office acceptance uses the actual page controls", () => {
  let root: Root, container: HTMLElement;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); control.lost = false; control.replace = false;
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
    vi.stubGlobal("requestAnimationFrame", () => 1); vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1280);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(580);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ isContextLost: () => control.lost, CURRENT_PROGRAM: 1, LINK_STATUS: 2, NO_ERROR: 0,
      getParameter: () => ({}), getProgramParameter: () => true, getError: () => 0 } as never);
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function (this: HTMLDialogElement) { this.open = true; } });
    Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function (this: HTMLDialogElement) { this.open = false; } });
    const nativeClick = HTMLElement.prototype.click;
    vi.spyOn(HTMLElement.prototype, "click").mockImplementation(function (this: HTMLElement) { act(() => nativeClick.call(this)); });
    container = document.createElement("main"); document.body.append(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root?.unmount()); container?.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal"); Reflect.deleteProperty(HTMLDialogElement.prototype, "close"); });
  async function wait<T>(read: () => Promise<T | null> | T | null): Promise<T> {
    let value: T | null = null;
    await vi.waitFor(async () => { await act(async () => {}); value = await read(); expect(value, read.toString()).not.toBeNull(); });
    return value!;
  }
  async function exercise(language: "zh" | "en") {
    const tasks = ["first", "second"].map(id => ({ ...createFictionalDemoTask(language), id,
      reportSections: { market_report: "Fictional saved research for isolated WebView acceptance." }, agentStatuses: { "Market Analyst": "completed" as const } }));
    const settings = { ...defaultGlobalSettings(), systemLanguage: language };
    control.center.mockImplementation(() => ({ settings, sortedTasks: tasks, hydrated: true, getTask: (id: string) => tasks.find(task => task.id === id), getTaskDisplayStatus: (task: typeof tasks[number]) => task.status }));
    await act(async () => root.render(createElement(Page)));
    await inspectOffice(tasks[0], tasks[1], language, { wait, navigate: async path => { expect(path).toBe("/office"); },
      button: (scope, text) => { const result = [...scope.querySelectorAll<HTMLButtonElement>("button")].filter(button => button.textContent?.trim() === text); expect(result).toHaveLength(1); return result[0]; },
      setValue: (select, value) => {
        act(() => { select.value = value; select.dispatchEvent(new Event("change", { bubbles: true })); });
        if (control.replace && value === "second") { const canvas = container.querySelector("canvas")!; canvas.replaceWith(canvas.cloneNode()); }
      },
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector<HTMLSelectElement>("#office-task")?.value).toBe("first");
  }
  it.each(["zh", "en"] as const)("opens the delivered role and preserves scene/preferences in %s", exercise);
  it("rejects a lost graphics context", async () => { control.lost = true; await expect(exercise("en")).rejects.toThrow(DriverFault); });
  it("rejects a scene replacement during a task switch", async () => { control.replace = true; await expect(exercise("en")).rejects.toThrow(DriverFault); });
});
