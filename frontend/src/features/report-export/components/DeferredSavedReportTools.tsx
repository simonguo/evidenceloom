"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { SavedReportToolsProps, SavedReportToolView } from "../saved-report-tools-types";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";

type Tools = ComponentType<SavedReportToolsProps>;
const ready: Partial<Record<SavedReportToolView, Tools>> = {};
const pending: Partial<Record<SavedReportToolView, Promise<Tools>>> = {};
const loaders = {
  comparison: () => import("./SavedReportComparisonTools").then(module => module.SavedReportComparisonTools),
  numeric: () => import("./SavedReportNumericTools").then(module => module.SavedReportNumericTools),
  technical: () => import("./SavedReportTechnicalTools").then(module => module.SavedReportTechnicalTools),
};
function loadTools(view: SavedReportToolView) {
  return pending[view] ??= loaders[view]().then(component => {
    ready[view] = component;
    return component;
  }).catch(error => { delete pending[view]; throw error; });
}

/** Each tool loads independently; loaded tools reopen synchronously. */
export function DeferredSavedReportTools(props: SavedReportToolsProps) {
  return <SelectedReportTools key={props.view} {...props} />;
}

function SelectedReportTools(props: SavedReportToolsProps) {
  const [Tools, setTools] = useState(() => ready[props.view]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (Tools) return;
    let active = true;
    void loadTools(props.view).then(component => { if (active) setTools(() => component); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [Tools, attempt, props.view]);
  if (Tools) return <Tools {...props} />;
  const zh = props.language === "zh";
  if (failed) return <div role="alert" className="space-y-3 rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">
    <p>{zh ? "审阅工具未能加载。" : "Review tools could not be loaded."}</p>
    <button type="button" className="vercel-button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{zh ? "重试" : "Retry"}</button>
  </div>;
  return <TaskPanelLoading label={zh ? "正在加载审阅工具…" : "Loading review tools…"} />;
}
