import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { OfficeScene } from "./OfficeScene";
import type { OfficeSeat } from "../lib/office-model";

const { office } = vi.hoisted(() => ({ office: { update: vi.fn(), resize: vi.fn(() => []), render: vi.fn(), dispose: vi.fn() } }));
vi.mock("../lib/office-scene", () => ({ createOfficeScene: () => office }));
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
  const motion = new EventTarget() as EventTarget & { matches: boolean }; motion.matches = false;
  vi.stubGlobal("matchMedia", () => motion);
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  const seat: OfficeSeat = { agent: "Market Analyst", team: "Analyst Team", number: 1, x: 0, z: 0, state: "in_progress" };
  const render = async (state: OfficeSeat["state"]) => act(async () => root.render(createElement(OfficeScene, { seats: [{ ...seat, state }], selected: seat.agent, language: "en", paused: false, onSelect: () => {} })));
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
  } finally { await act(async () => root.unmount()); container.remove(); }
  expect(frames.size).toBe(0); expect(office.dispose).toHaveBeenCalledTimes(1); expect(disconnect).toHaveBeenCalledTimes(2);
});
