"use client";

import { lazy, Suspense, useId, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { ArrowUpRight, FileCheck2, FileClock, FileSearch, X } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";
import { useModalDialog } from "@/components/task-center/components/useModalDialog";
import { taskConclusion } from "@/components/task-center/decision-report/conclusion";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { formatDuration } from "@/components/task-center/utils";
import { ResearchOffice } from "@/features/research-office/components/ResearchOffice";
import { LiveAnalysisProgress } from "./LiveAnalysisProgress";

const TaskDecisionReport = lazy(async () => ({
  default: (await import("@/components/task-center/components/TaskDecisionReport")).TaskDecisionReport,
}));

type WorkspaceProps = {
  task: AnalysisTask;
  status: TaskDisplayStatus;
  language: SystemLanguage;
  identity?: object | string;
  onHistory: (versionId?: string) => void;
  onDetails: () => void;
};

export function TaskResearchWorkspace({ task, status, language, identity, onHistory, onDetails }: WorkspaceProps) {
  const [reader, setReader] = useState<{ identity: WorkspaceProps["identity"] } | null>(null);
  const readerOpen = reader !== null && reader.identity === identity;
  const closeReader = () => setReader(null);
  const zh = language === "zh";
  const label = zh ? "投资结论" : "Investment conclusion";
  const live = status === "starting" || status === "running";
  const { complete, review, incomplete, title } = taskConclusion(task, status, language);
  const duration = formatDuration(task.stats.elapsedSeconds);
  const detail = complete
    ? review
      ? (zh ? "现有证据不足以给出交易建议" : "Available evidence does not support a trade recommendation")
      : (zh ? "本轮论证与依据已保存" : "Reasoning and sources are saved for this run")
    : incomplete.description;
  const StatusIcon = review ? FileSearch : complete ? FileCheck2 : FileClock;

  return <div className="flex min-w-0 flex-1 flex-col">
    <ResearchOffice task={task} status={status} language={language} identity={identity} />
    <section aria-label={live ? (zh ? "分析进度" : "Analysis progress") : label}
      className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-[#31414f] bg-[#111b24] px-4 py-3 lg:px-6">
      {live ? <LiveAnalysisProgress task={task} starting={status === "starting"} language={language} onDetails={onDetails} />
      : <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className={clsx("grid size-10 shrink-0 place-items-center rounded-lg border",
          review ? "border-amber-200/20 bg-amber-200/10 text-amber-200" : complete
            ? "border-sky-300/20 bg-sky-300/10 text-sky-200" : "border-slate-400/20 bg-slate-400/10 text-slate-300")}>
          <StatusIcon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3 className="text-xs font-medium text-slate-400">{label}</h3>
            <p aria-live="polite" className={clsx("text-base font-semibold tracking-tight", review ? "text-amber-200" : "text-slate-100")}>{title}</p>
          </div>
          <p className="mt-0.5 text-xs leading-5 text-slate-400">
            {detail}
            {complete && task.stats.elapsedSeconds > 0 && <span className="ml-2 whitespace-nowrap tabular-nums text-slate-400">· {zh ? `本轮耗时 ${duration}` : `Run time ${duration}`}</span>}
          </p>
        </div>
      </div>}
      {(complete || task.reportVersions.length > 0) && <button type="button" aria-haspopup="dialog"
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          setReader({ identity });
        }}
        className="vercel-button min-h-9 shrink-0 text-xs">
        {complete ? (zh ? "查看依据" : "Read the reasoning") : (zh ? "查看已有报告" : "View saved report")}
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </button>}
    </section>
    {readerOpen && <ConclusionDrawer task={task} status={status} language={language} label={label} onClose={closeReader} onHistory={versionId => {
      closeReader();
      onHistory(versionId);
    }} />}
  </div>;
}

function ConclusionDrawer({ task, status, language, label, onClose, onHistory }: Omit<WorkspaceProps, "identity" | "onDetails"> & {
  label: string;
  onClose: () => void;
}) {
  const ref = useModalDialog();
  const titleId = useId();
  return createPortal(
    <dialog ref={ref} tabIndex={-1} aria-labelledby={titleId} aria-modal="true"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-inherit backdrop:bg-black/55">
      <div className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col border-l border-[#31414f] bg-zinc-950 shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#31414f] bg-[#111b24] px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-white">{label}</h2>
            <p className="mt-1 text-xs text-slate-400">{task.ticker} · <time dateTime={task.analysisDate}>{task.analysisDate}</time></p>
          </div>
          <button type="button" onClick={onClose} aria-label={language === "zh" ? "关闭投资结论" : "Close investment conclusion"}
            className="grid size-9 shrink-0 place-items-center rounded-md border border-white/15 text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <Suspense fallback={<TaskPanelLoading label={language === "zh" ? "正在加载依据…" : "Loading the reasoning…"} />}>
            <TaskDecisionReport task={task} status={status} language={language} onHistory={onHistory} onResearch={onClose} />
          </Suspense>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
