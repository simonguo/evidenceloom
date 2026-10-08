"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { GlobalSettings } from "@/lib/types";
import { getRuntimeAdapter } from "@/lib/runtime";
import { createChartResource } from "./lib/chart-resource";

export function useTaskChart({ enabled, symbol, date, settings, identity }: {
  enabled: boolean; symbol: string; date: string; settings: GlobalSettings; identity: unknown;
}) {
  const resource = useMemo(() => ({ identity, ...createChartResource(
    () => getRuntimeAdapter().loadOhlcvChartData(symbol, date, settings),
  ) }), [symbol, date, settings, identity]);
  const snapshot = useSyncExternalStore(resource.subscribe, resource.getSnapshot, resource.getSnapshot);
  useEffect(() => { if (enabled) resource.load(); }, [enabled, resource]);
  return { ...snapshot, refresh: () => { if (enabled) resource.load(true); } };
}
