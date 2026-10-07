/** One outstanding frame; static scenes render only after invalidation. */
export function createFrameLoop(draw: (time: number) => void, request = requestAnimationFrame, cancel = cancelAnimationFrame) {
  let frame: number | undefined, disposed = false, visible = true, moving = false, dirty = true, last = -Infinity;
  function schedule() {
    if (!disposed && visible && frame === undefined && (dirty || moving)) frame = request(tick);
  }
  function tick(time: number) {
    frame = undefined;
    if (disposed || !visible) return;
    if (dirty || time - last >= 1000 / 30) { dirty = false; last = time; draw(time); }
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
