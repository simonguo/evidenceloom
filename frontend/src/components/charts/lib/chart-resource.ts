import type { OhlcvBar } from "@/lib/types";

export type ChartSnapshot = {
  phase: "idle" | "loading" | "ready" | "error";
  data: OhlcvBar[];
  error: string;
};

/** One task-page request, shared across tab visits and Strict Mode effect replay. */
export function createChartResource(fetchBars: () => Promise<OhlcvBar[]>) {
  let snapshot: ChartSnapshot = { phase: "idle", data: [], error: "" };
  const listeners = new Set<() => void>();
  const publish = (next: ChartSnapshot) => { snapshot = next; listeners.forEach(notify => notify()); };
  return {
    getSnapshot: () => snapshot,
    subscribe(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify); }; },
    load(refresh = false) {
      if (snapshot.phase === "loading" || (!refresh && snapshot.phase !== "idle")) return;
      publish({ ...snapshot, phase: "loading", error: "" });
      void Promise.resolve().then(fetchBars).then(
        data => publish({ phase: "ready", data, error: "" }),
        error => publish({ ...snapshot, phase: "error", error: error instanceof Error ? error.message : String(error) }),
      );
    },
  };
}
