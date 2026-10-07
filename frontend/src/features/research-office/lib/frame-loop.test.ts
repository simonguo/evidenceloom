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
});
