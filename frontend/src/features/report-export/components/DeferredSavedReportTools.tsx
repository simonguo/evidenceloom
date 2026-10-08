"use client";

import { useEffect, useState } from "react";
import type { SavedReportToolsContent, SavedReportToolsProps } from "./SavedReportToolsContent";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";

type Tools = typeof SavedReportToolsContent;
let ready: Tools | undefined;
let pending: Promise<Tools> | undefined;
function loadTools() {
  return pending ??= import("./SavedReportToolsContent").then(module => {
    ready = module.SavedReportToolsContent;
    return ready;
  }).catch(error => { pending = undefined; throw error; });
}

/** Reading never imports the inspectors. Once loaded, tools open synchronously. */
export function DeferredSavedReportTools(props: SavedReportToolsProps) {
  const [Tools, setTools] = useState(() => ready);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (Tools) return;
    let active = true;
    void loadTools().then(component => { if (active) setTools(() => component); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [Tools, attempt]);
  if (Tools) return <Tools {...props} />;
  const zh = props.language === "zh";
  if (failed) return <div role="alert" className="space-y-3 rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">
    <p>{zh ? "审阅工具未能加载。" : "Review tools could not be loaded."}</p>
    <button type="button" className="vercel-button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{zh ? "重试" : "Retry"}</button>
  </div>;
  return <TaskPanelLoading label={zh ? "正在加载审阅工具…" : "Loading review tools…"} />;
}
