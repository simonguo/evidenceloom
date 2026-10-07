"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";
import { loadReportHistory, readyReportHistory } from "../lib/report-history-loader";
import type { ReportVersionsPanel } from "./ReportVersionsPanel";

/** A loaded module renders synchronously, without a fresh lazy/Suspense fallback on first use. */
export function DeferredReportVersionsPanel(props: ComponentProps<typeof ReportVersionsPanel>) {
  const [Panel, setPanel] = useState(readyReportHistory);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (Panel) return;
    let active = true;
    void loadReportHistory().then(component => {
      if (active) setPanel(() => component);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [Panel, attempt]);
  if (Panel) return <Panel {...props} />;
  const zh = props.language === "zh";
  if (failed) return <div role="alert" className="space-y-3 rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">
    <p>{zh ? "报告页面未能加载。" : "The report view could not be loaded."}</p>
    <button type="button" className="vercel-button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{zh ? "重试" : "Retry"}</button>
  </div>;
  return <TaskPanelLoading label={zh ? "正在加载报告…" : "Loading reports…"} />;
}
