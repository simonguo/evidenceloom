import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfficeSeat } from "../lib/office-model";
import { OfficeScene } from "./OfficeScene";

const create = vi.hoisted(() => vi.fn());
vi.mock("../lib/office-scene", () => ({ createOfficeScene: create }));
const seat: OfficeSeat = { agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state: "in_progress" };
const renderer = () => ({ update: vi.fn(), resize: vi.fn(() => [{ agent: seat.agent, left: 50, top: 50 }]), render: vi.fn(), dispose: vi.fn() });

describe("recoverable office graphics", () => {
  let element: HTMLDivElement, root: Root, frames: Map<number, FrameRequestCallback>, nextFrame: number;
  let renderers: ReturnType<typeof renderer>[], resizes: Array<{ callback: () => void; disconnect: ReturnType<typeof vi.fn> }>;
  const select = vi.fn();
  const render = (state: OfficeSeat["state"] = "in_progress", language: "en" | "zh" = "en") => act(async () => root.render(createElement(OfficeScene, { seats: [{ ...seat, state }], selected: seat.agent, language, onSelect: select })));
  const step = (time: number) => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(time)); };
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    frames = new Map(); nextFrame = 0; renderers = []; resizes = []; select.mockClear();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++nextFrame, callback); return nextFrame; });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
    vi.stubGlobal("ResizeObserver", class {
      disconnect = vi.fn();
      constructor(callback: () => void) { resizes.push({ callback, disconnect: this.disconnect }); }
      observe() {}
    });
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(580);
    create.mockReset().mockImplementation(() => { const office = renderer(); renderers.push(office); return office; });
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it.each(["update", "resize", "paint", "frame"])("contains a %s failure, releases graphics and retries using the latest role state", async stage => {
    create.mockImplementationOnce(() => {
      const office = renderer(); renderers.push(office);
      if (stage !== "frame") office[stage === "paint" ? "render" : stage as "update" | "resize"].mockImplementationOnce(() => { throw new Error("Owned graphics failure"); });
      return office;
    });
    await render();
    if (stage === "frame") {
      renderers[0].render.mockImplementationOnce(() => { throw new Error("Owned frame failure"); });
      await act(async () => step(0));
    }
    expect(element.querySelector('[role="status"]')?.textContent).toContain("3D view unavailable");
    expect(element.querySelector("canvas")).toBeNull(); expect(frames.size).toBe(0);
    const floorRole = element.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    expect(floorRole.getAttribute("data-working")).toBe("true");
    expect(floorRole.getAttribute("aria-current")).toBe("true");
    await act(async () => floorRole.click());
    expect(select).toHaveBeenCalledWith(seat.agent);
    expect(renderers[0].dispose).toHaveBeenCalledTimes(1);
    expect(resizes[0].disconnect).toHaveBeenCalledTimes(1);
    const oldCanvas = create.mock.calls[0][0] as HTMLCanvasElement;
    await render("completed"); expect(create).toHaveBeenCalledTimes(1);
    const retry = element.querySelector<HTMLButtonElement>("button")!;
    await act(async () => { retry.focus(); retry.click(); });
    expect(create).toHaveBeenCalledTimes(2);
    expect(element.querySelector("canvas")).not.toBe(oldCanvas);
    expect(element.querySelector('[role="status"]')).toBeNull();
    expect(document.activeElement).toBe(element.querySelector('[role="group"]'));
    expect(renderers[1].update).toHaveBeenLastCalledWith([expect.objectContaining({ state: "completed" })], seat.agent);
    await act(async () => { resizes[0].callback(); oldCanvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); step(100); });
    expect(element.querySelector('[role="status"]')).toBeNull(); expect(frames.size).toBe(0);
    expect(renderers[0].dispose).toHaveBeenCalledTimes(1);
    await act(async () => element.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!.click());
    expect(select).toHaveBeenCalledWith(seat.agent);
  });

  it.each(["en", "zh"] as const)("keeps focus after a failed retry and can recover later (%s)", async language => {
    create.mockImplementationOnce(() => { throw new Error("No graphics context"); });
    create.mockImplementationOnce(() => { throw new Error("Still unavailable"); });
    await render("completed", language);
    const retry = element.querySelector<HTMLButtonElement>("button")!;
    expect(retry.textContent).toBe(language === "zh" ? "重试 3D 视图" : "Retry 3D view");
    await act(async () => { retry.focus(); retry.click(); });
    expect(document.activeElement).toBe(retry); expect(element.querySelector("canvas")).toBeNull();
    await act(async () => retry.click());
    expect(element.querySelectorAll("canvas")).toHaveLength(1);
    expect(element.querySelector('[role="status"]')).toBeNull();
    expect(document.activeElement).toBe(element.querySelector('[role="group"]'));
  });

  it("contains disposal errors and ignores late callbacks from a retired renderer", async () => {
    await render(); const oldFrame = [...frames.values()][0];
    renderers[0].dispose.mockImplementationOnce(() => { throw new Error("Driver disposal failed"); });
    await act(async () => element.querySelector("canvas")!.dispatchEvent(new Event("webglcontextlost", { cancelable: true })));
    expect(frames.size).toBe(0); expect(element.querySelector("canvas")).toBeNull();
    await act(async () => element.querySelector<HTMLButtonElement>("button")!.click());
    const count = renderers[1].render.mock.calls.length;
    await act(async () => { oldFrame(50); resizes[0].callback(); });
    expect(renderers[1].render).toHaveBeenCalledTimes(count);
    expect(renderers[0].dispose).toHaveBeenCalledTimes(1);
    expect(element.querySelector('[role="status"]')).toBeNull();
  });

  it("clears a first-setup failure when Strict Mode's replacement setup succeeds", async () => {
    create.mockImplementationOnce(() => { throw new Error("First setup unavailable"); });
    await act(async () => root.render(createElement(StrictMode, null, createElement(OfficeScene, { seats: [seat], selected: seat.agent, language: "en", onSelect: select }))));
    expect(create).toHaveBeenCalledTimes(2);
    expect(element.querySelectorAll("canvas")).toHaveLength(1);
    expect(element.querySelector('[role="status"]')).toBeNull();
  });
});
