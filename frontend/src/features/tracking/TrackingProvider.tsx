"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTaskCenter } from "@/components/task-center/context";
import { getRuntimeAdapter, isTauriRuntime } from "@/lib/runtime";
import { priceSnapshot } from "./calendar";
import { trackingRows, upsert, type Row } from "./model";
import { useBook } from "./useBook";

type Tracking = ReturnType<typeof useBook> & {
  now: Date;
  rows: Row[];
  checking: string;
  desktop: boolean;
  refresh: (row: Row) => Promise<void>;
};
const Context = createContext<Tracking | null>(null);
export function useTrackingOptional() {
  return useContext(Context);
}
export function useTracking() {
  const state = useTrackingOptional();
  if (!state) throw Error("Missing tracking provider");
  return state;
}

export function TrackingProvider({ children }: { children: ReactNode }) {
  const { hydrated, tasks, settings, taskCreationState } = useTaskCenter();
  const store = useBook(hydrated);
  const { book, save, phase } = store;
  const [now, setNow] = useState(() => new Date());
  const [checking, setChecking] = useState("");
  const active = useRef(false);
  const desktop = hydrated && isTauriRuntime();
  const enabled = book.plans.length > 0 || book.entries.length > 0;
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [enabled]);
  // Show only confirmed report versions while a desktop write is still pending.
  const [confirmed, setConfirmed] = useState<typeof tasks>([]);
  useEffect(() => {
    if (!enabled) {
      setConfirmed((previous) => (previous.length ? [] : previous));
      return;
    }
    if (taskCreationState === "ready") setConfirmed(tasks);
  }, [tasks, taskCreationState, enabled]);
  const available = taskCreationState === "ready" ? tasks : confirmed;
  const rows = useMemo(() => trackingRows(book, available, now), [book, available, now]);
  const refresh = useCallback(
    async ({ plan, clock, task }: Row) => {
      if (
        !desktop ||
        taskCreationState !== "ready" ||
        !task ||
        plan.demo ||
        !plan.quotes ||
        plan.paused ||
        active.current ||
        phase !== "ready"
      )
        return;
      active.current = true;
      setChecking(plan.id);
      try {
        const bars = await getRuntimeAdapter()
          .loadOhlcvChartData(plan.ticker, clock.session, settings)
          .catch(() => []);
        const quote = priceSnapshot(plan, bars, clock.session, new Date());
        await save((current) => {
          const present = current.plans.find((p) => p.id === plan.id);
          if (
            !present ||
            present.taskId !== plan.taskId ||
            present.paused ||
            !present.quotes ||
            present.ruleStart !== plan.ruleStart ||
            present.level !== plan.level ||
            present.direction !== plan.direction ||
            present.market !== plan.market
          )
            return current;
          // Don't restore an old price alert marked read while a later download was in flight.
          if (quote.crossed === plan.quote?.crossed) quote.crossed = present.quote?.crossed;
          const recovered =
            quote.status === "ok" && (present.seenIssue === "unavailable" || present.seenIssue === "delayed");
          return upsert(current, { ...present, quote, seenIssue: recovered ? undefined : present.seenIssue });
        });
      } finally {
        active.current = false;
        setChecking("");
      }
    },
    [desktop, phase, taskCreationState, save, settings],
  );
  // One request at a time across all pages. A failed or missing daily bar is retried
  // once at the next checkpoint, or manually. This path never submits a model job.
  useEffect(() => {
    if (!desktop || phase !== "ready" || checking || taskCreationState !== "ready") return;
    const due = rows.find(
      ({ plan, clock, task }) =>
        task && !plan.paused && !plan.demo && plan.quotes && (!plan.quote || plan.quote.session < clock.session),
    );
    if (!due) return;
    const timer = setTimeout(() => void refresh(due), 600);
    return () => clearTimeout(timer);
  }, [rows, checking, desktop, phase, taskCreationState, refresh]);
  return <Context.Provider value={{ ...store, rows, now, checking, refresh, desktop }}>{children}</Context.Provider>;
}
