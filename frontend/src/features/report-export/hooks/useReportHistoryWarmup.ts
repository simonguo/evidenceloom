"use client";

import { useEffect } from "react";
import { loadReportHistory } from "../lib/report-history-loader";

/** Fetch the panel code without mounting inspectors or processing saved reports. */
export function warmReportHistory() {
  void loadReportHistory().catch(() => {
    // Speculative loading must not interrupt reading; opening the tab still uses its normal loader.
  });
}

export function useReportHistoryWarmup(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    if (typeof window.requestIdleCallback === "function" && typeof window.cancelIdleCallback === "function") {
      const pending = window.requestIdleCallback(warmReportHistory);
      return () => window.cancelIdleCallback(pending);
    }
    const pending = window.setTimeout(warmReportHistory, 250);
    return () => window.clearTimeout(pending);
  }, [enabled]);
}
