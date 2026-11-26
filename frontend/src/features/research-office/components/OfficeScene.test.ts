import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OfficeScene } from "./OfficeScene";
import type { OfficeSeat } from "../lib/office-model";

const { office, create } = vi.hoisted(() => ({ create: vi.fn(), office: { update: vi.fn(), resize: vi.fn(() => []), render: vi.fn(), dispose: vi.fn() } }));
vi.mock("../lib/office-scene", () => ({ createOfficeScene: create }));
beforeEach(() => { create.mockReset().mockReturnValue(office); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });

it("stops animation on authoritative stop, reduced motion and offscreen; releases renderer on unmount", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const frames = new Map<number, FrameRequestCallback>(); let frame = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++frame, cb); return frame; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  let intersection!: (entries: { isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  vi.stubGlobal("IntersectionObserver", class { constructor(cb: typeof intersection) { intersection = cb; } observe() {} disconnect = disconnect; });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect = disconnect; });
  let hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  const motion = new EventTarget() as EventTarget & { matches: boolean }; motion.matches = false;
  vi.stubGlobal("matchMedia", () => motion);
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  const seat: OfficeSeat = { agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state: "in_progress" };
  const render = async (state: OfficeSeat["state"]) => act(async () => root.render(createElement(OfficeScene, { seats: [{ ...seat, state }], selected: seat.agent, language: "en", onSelect: () => {} })));
  const step = (time: number) => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(cb => cb(time)); };
  try {
    await render("in_progress"); step(0); expect(office.render).toHaveBeenLastCalledWith(0, true); expect(frames.size).toBe(1);
    await render("stopped"); step(40); expect(office.render).toHaveBeenLastCalledWith(40, false); expect(frames.size).toBe(0);
    await render("in_progress");
    motion.matches = true; motion.dispatchEvent(new Event("change")); step(80);
    expect(office.render).toHaveBeenLastCalledWith(80, false); expect(frames.size).toBe(0);
    motion.matches = false; motion.dispatchEvent(new Event("change"));
    intersection([{ isIntersecting: false }]); expect(frames.size).toBe(0);
    intersection([{ isIntersecting: true }]); expect(frames.size).toBe(1);
    step(120); const beforeHidden = office.render.mock.calls.length;
    hidden = true; document.dispatchEvent(new Event("visibilitychange")); step(1000);
    expect(frames.size).toBe(0); expect(office.render).toHaveBeenCalledTimes(beforeHidden);
    hidden = false; document.dispatchEvent(new Event("visibilitychange")); step(1010);
    expect(office.render).toHaveBeenLastCalledWith(1010, true); expect(frames.size).toBe(1);
  } finally { await act(async () => root.unmount()); container.remove(); }
  expect(frames.size).toBe(0); expect(office.dispose).toHaveBeenCalledTimes(1); expect(disconnect).toHaveBeenCalledTimes(2);
});

it("isolates Strict Mode replay from delayed context loss while handling real context loss", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const frames = new Map<number, FrameRequestCallback>(); let frame = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++frame, cb); return frame; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  const releases: ReturnType<typeof vi.fn>[] = [];
  create.mockImplementation((canvas: HTMLCanvasElement) => {
    const dispose = vi.fn(() => queueMicrotask(() => canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }))));
    releases.push(dispose);
    return { ...office, dispose };
  });
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  const seat: OfficeSeat = { agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state: "in_progress" };
  try {
    await act(async () => root.render(createElement(StrictMode, null, createElement(OfficeScene, { seats: [seat], selected: seat.agent, language: "en", onSelect: () => {} }))));
    expect(create).toHaveBeenCalledTimes(2);
    const first = create.mock.calls[0][0] as HTMLCanvasElement;
    const current = create.mock.calls[1][0] as HTMLCanvasElement;
    expect(first).not.toBe(current); expect(first.isConnected).toBe(false);
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(container.querySelector("canvas")).toBe(current);
    expect(releases[0]).toHaveBeenCalledTimes(1); expect(releases[1]).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("3D view unavailable"); expect(frames.size).toBe(1);
    await act(async () => current.dispatchEvent(new Event("webglcontextlost", { cancelable: true })));
    expect(container.textContent).toContain("3D view unavailable");
    expect(container.querySelector("canvas")).toBeNull(); expect(frames.size).toBe(0);
    expect(releases[1]).toHaveBeenCalledTimes(1);
  } finally { await act(async () => root.unmount()); container.remove(); }
  expect(releases.every(dispose => dispose.mock.calls.length === 1)).toBe(true);
});

it.each(["in_progress", "completed"] as const)("does not redraw or reset cadence for unchanged %s role snapshots", async initialState => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const frames = new Map<number, FrameRequestCallback>(); let frame = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++frame, cb); return frame; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  const render = async (state: OfficeSeat["state"] = initialState, selected = "Market Analyst") => act(async () => root.render(createElement(OfficeScene, {
    // Native progress projections produce detached arrays even for log-only changes.
    seats: [{ agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state }],
    selected, language: "en", onSelect: () => {},
  })));
  const step = (time: number) => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(cb => cb(time)); };
  try {
    await render(); step(0); const updates = office.update.mock.calls.length;
    for (let index = 1; index <= 60; index++) {
      await render(); step(Math.round(index * 1000 / 60 * 10) / 10);
    }
    expect.soft(office.update).toHaveBeenCalledTimes(updates);
    expect.soft(office.render).toHaveBeenCalledTimes(initialState === "completed" ? 1 : 31);
    await render("in_progress", ""); step(1010);
    expect(office.update).toHaveBeenLastCalledWith(expect.any(Array), "");
    expect(office.render).toHaveBeenLastCalledWith(1010, true);
    await render("completed", ""); step(1020);
    expect(office.update).toHaveBeenLastCalledWith([expect.objectContaining({ state: "completed" })], "");
    expect(office.render).toHaveBeenLastCalledWith(1020, false);
    expect(frames.size).toBe(0);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

it("highlights every active role and brings the followed workstation into a narrow viewport", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(704);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(360);

  const seats: OfficeSeat[] = [
    { agent: "Market Analyst", team: "Analyst Team", number: 1, x: -10, z: 0, state: "in_progress" },
    { agent: "News Analyst", team: "Analyst Team", number: 3, x: 8, z: 0, state: "in_progress" },
  ];
  const resize = vi.fn(() => seats.map((seat, index) => ({ agent: seat.agent, top: 50, left: 20 + 60 * index, width: 100 })));
  create.mockReturnValue({ ...office, resize });
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  const render = (next: OfficeSeat[], selected: string) => act(async () => root.render(createElement(OfficeScene, {
    seats: next, selected, language: "en", onSelect: () => {},
  })));
  try {
    await render(seats, seats[0].agent);
    expect(container.querySelectorAll('button[data-working="true"]')).toHaveLength(2);
    const viewport = container.firstElementChild as HTMLElement;
    const scrollTo = vi.fn();
    Object.defineProperties(viewport, { clientWidth: { value: 400 }, scrollWidth: { value: 704 }, scrollTo: { value: scrollTo } });
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 400, 360));
    const news = container.querySelector<HTMLButtonElement>('[aria-label="3. News Analyst · Working"]')!;
    vi.spyOn(news, "getBoundingClientRect").mockReturnValue(new DOMRect(500, 100, 100, 44));
    await render([{ ...seats[0], state: "completed" }, seats[1]], seats[1].agent);
    expect(container.querySelectorAll('button[data-working="true"]')).toHaveLength(1);
    expect(news.getAttribute("aria-current")).toBe("true");
    expect(scrollTo).toHaveBeenCalledWith({ left: 350, behavior: "smooth" });
    expect(document.activeElement).not.toBe(news);
  } finally { await act(async () => root.unmount()); container.remove(); }
});
