/** One outstanding frame; static scenes render only after invalidation. */
export function createFrameLoop(draw: (time: number) => void, request = requestAnimationFrame, cancel = cancelAnimationFrame) {
  const interval = 1000 / 30, clockTolerance = 0.1;
  let frame: number | undefined, disposed = false, visible = true, moving = false, dirty = true, nextDraw = -Infinity;
  function schedule() {
    if (!disposed && visible && frame === undefined && (dirty || moving)) frame = request(tick);
  }
  function tick(time: number) {
    frame = undefined;
    if (disposed || !visible) return;
    if (dirty || time + clockTolerance >= nextDraw) {
      // Keep the 30 Hz timeline instead of accumulating each callback's delay.
      // Browser timestamps can be rounded to tenths of a millisecond. Skip missed
      // deadlines after a stall, without emitting a burst of catch-up frames.
      nextDraw = dirty ? time + interval
        : nextDraw + (Math.floor(Math.max(0, time + clockTolerance - nextDraw) / interval) + 1) * interval;
      dirty = false; draw(time);
    }
    schedule();
  }
  return {
    invalidate() { dirty = true; schedule(); },
    configure(next: { visible: boolean; moving: boolean }) {
      visible = next.visible; moving = next.moving; dirty = true;
      if (!visible && frame !== undefined) { cancel(frame); frame = undefined; }
      schedule();
    },
    dispose() { disposed = true; if (frame !== undefined) cancel(frame); frame = undefined; },
  };
}
