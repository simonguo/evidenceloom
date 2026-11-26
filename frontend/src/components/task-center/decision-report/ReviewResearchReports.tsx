"use client";

import { useState } from "react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { reportTitle } from "../utils";
import { DecisionReportBody } from "./DecisionReportBody";

const reviewReports = ["market_report", "fundamentals_report", "news_report", "sentiment_report"] as const;

export function ReviewResearchReports({ task, language }: { task: AnalysisTask; language: SystemLanguage }) {
  const [opened, setOpened] = useState<Partial<Record<(typeof reviewReports)[number], string>>>({});
  const reports = reviewReports.filter(key => task.reportSections[key]?.trim());
  if (!reports.length) return null;
  const zh = language === "zh";
  return <section aria-label={zh ? "已交付的研究报告" : "Completed research reports"} className="mt-5 border-t border-zinc-800 pt-5">
    <h4 className="text-sm font-semibold text-white">{zh ? "已交付的研究报告" : "Completed research reports"}</h4>
    {task.evidenceValidation && <p className="mt-2 text-xs text-amber-200">
      {zh ? "本版证据附件无法核对。下方仍可阅读分析师原始报告。" : "The saved evidence for this version is unavailable for verification. The original analyst reports are available below."}
    </p>}
    <div className="mt-3 space-y-2">
      {reports.map(key => {
        const content = task.reportSections[key]!;
        const open = opened[key] === content;
        return <details key={key} open={open} onToggle={event => {
          const next = event.currentTarget.open ? content : undefined;
          setOpened(current => current[key] === next ? current : { ...current, [key]: next });
        }} className="rounded-lg border border-zinc-800 bg-zinc-950">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-zinc-200 hover:text-white focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-sky-300">{reportTitle(key, language)}</summary>
          {open && <div className="border-t border-zinc-800 px-4 py-3"><DecisionReportBody task={task} reportKey={key} language={language} /></div>}
        </details>;
      })}
    </div>
  </section>;
}
