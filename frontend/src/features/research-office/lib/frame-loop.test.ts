import { describe, expect, it, vi } from "vitest";
import { createFrameLoop } from "./frame-loop";

describe("office render lifecycle", () => {
  it("renders idle scenes once, suspends when hidden, and cancels on disposal", () => {
    const pending = new Map<number, FrameRequestCallback>(); let id = 0;
    const request = (callback: FrameRequestCallback) => { pending.set(++id, callback); return id; };
    const cancel = (handle: number) => { pending.delete(handle); };
    const draw = vi.fn();
    const loop = createFrameLoop(draw, request, cancel);
    const step = (time: number) => { const frames = [...pending.values()]; pending.clear(); frames.forEach(callback => callback(time)); };
    loop.invalidate(); loop.invalidate(); expect(pending.size).toBe(1);
    step(0); expect(draw).toHaveBeenCalledTimes(1); expect(pending.size).toBe(0);
    loop.configure({ visible: true, moving: true }); step(40); expect(pending.size).toBe(1);
    loop.configure({ visible: false, moving: true }); expect(pending.size).toBe(0);
    loop.invalidate(); expect(pending.size).toBe(0);
    loop.configure({ visible: true, moving: false }); step(80); expect(pending.size).toBe(0);
    loop.configure({ visible: true, moving: true }); loop.dispose(); expect(pending.size).toBe(0);
    loop.invalidate(); expect(pending.size).toBe(0);
  });
  it.each([60, 120])("keeps a steady 30 Hz cadence on a %i Hz display", (refreshRate) => {
    const pending = new Map<number, FrameRequestCallback>(); let id = 0;
    const request = (callback: FrameRequestCallback) => { pending.set(++id, callback); return id; };
    const timestamps: number[] = [];
    const loop = createFrameLoop(time => timestamps.push(time), request, handle => { pending.delete(handle); });
    loop.configure({ visible: true, moving: true });
    for (let index = 0; index <= refreshRate * 10; index++) {
      const time = Math.round(index * 1000 / refreshRate * 10) / 10;
      const frames = [...pending.values()]; pending.clear(); frames.forEach(callback => callback(time));
      expect(pending.size).toBe(1);
    }
    loop.dispose();
    expect(timestamps).toHaveLength(301); // Initial frame plus ten seconds at 30 Hz.
    const gaps = timestamps.slice(1).map((time, index) => time - timestamps[index]);
    expect(Math.min(...gaps)).toBeGreaterThan(33.2);
    expect(Math.max(...gaps)).toBeLessThan(33.5);
    expect(pending.size).toBe(0);
  });

  it("does not burst to catch up after a delayed frame and resumes hidden scenes immediately", () => {
    const pending = new Map<number, FrameRequestCallback>(); let id = 0;
    const timestamps: number[] = [];
    const loop = createFrameLoop(time => timestamps.push(time), callback => { pending.set(++id, callback); return id; }, handle => { pending.delete(handle); });
    const step = (time: number) => { const frames = [...pending.values()]; pending.clear(); frames.forEach(callback => callback(time)); };
    loop.configure({ visible: true, moving: true }); step(0); step(1000); step(1016.7); step(1033.3);
    expect(timestamps).toEqual([0, 1000, 1033.3]);
    loop.configure({ visible: false, moving: true }); step(2000);
    expect(pending.size).toBe(0);
    loop.configure({ visible: true, moving: true }); step(2010);
    expect(timestamps.at(-1)).toBe(2010);
    loop.configure({ visible: true, moving: false }); step(2020); step(3000);
    expect(timestamps.at(-1)).toBe(2020); expect(pending.size).toBe(0);
    loop.dispose();
  });

});
