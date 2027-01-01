"use client";

import { createPortal } from "react-dom";
import { lazy, Suspense, useId } from "react";
import { X } from "lucide-react";
import clsx from "clsx";
import { createTranslator } from "@/lib/i18n";
import type { AnalysisTask, LogEntry, SystemLanguage } from "@/lib/types";
import { reportWorkflow } from "../constants";
import { agentLabel, agentRole, reportTitle } from "../utils";
import { agentDisplayStatus, type TaskDisplayStatus } from "../queue/task-display-status";
import { useModalDialog } from "./useModalDialog";

const ReportMarkdown = lazy(async () => ({ default: (await import("./ReportMarkdown")).ReportMarkdown }));

export function AgentProcessDrawer({
  task,
  taskStatus,
  agent,
  activeReports,
  language,
  onSelectAgent,
  onClose,
}: {
  task: AnalysisTask;
  taskStatus: TaskDisplayStatus;
  agent: string;
  activeReports: Array<[string, string | null]>;
  language: SystemLanguage;
  onSelectAgent: (agent: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useModalDialog();
  const titleId = useId();
  if (typeof document === "undefined") return null;

  const t = createTranslator(language);
  const status = task.agentStatuses[agent];
  const displayStatus = agentDisplayStatus(status ?? "pending", taskStatus);
  const progressUnconfirmed = status === "in_progress" && displayStatus !== "in_progress";
  const reportKey = reportWorkflow.find((item) => item.agent === agent)?.key ?? "";
  const reportContent = reportKey ? textValue(task.reportSections[reportKey]) : "";
  const liveContent = status === "in_progress" ? visibleProcessContent(task, agent) : "";
  const agentLogs = task.logs.filter((log) => log.agent === agent).slice(0, 20);
  const showingProcess = status === "in_progress" && (Boolean(liveContent) || agentLogs.length > 0);
  const mainContent = showingProcess ? liveContent : reportContent;

  return createPortal(
    <dialog ref={dialogRef} tabIndex={-1} aria-labelledby={titleId} aria-modal="true"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-inherit backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <aside className="absolute bottom-0 right-0 top-0 flex w-full max-w-3xl flex-col border-l border-zinc-800 bg-[#101215] shadow-2xl">
        <div className="border-b border-zinc-900 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-zinc-500">{progressUnconfirmed ? t("lastConfirmedProgress") : showingProcess ? t("thinkingProcess") : t("currentReport")}</div>
              <h3 id={titleId} className="mt-1 text-lg font-semibold text-white">{agentLabel(agent, language)}</h3>
              <p className="mt-1 text-sm text-zinc-500">{agentRole(agent, language)}</p>
            </div>
            <button type="button" aria-label={language === "zh" ? "关闭角色详情" : "Close role details"} onClick={onClose} className="inline-flex size-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
              <X className="size-4" />
            </button>
          </div>
          {activeReports.length > 1 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {activeReports.map(([key], index) => {
                const reportAgent = reportWorkflow.find((item) => item.key === key)?.agent;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === reportKey}
                    onClick={() => reportAgent && onSelectAgent(reportAgent)}
                    className={clsx(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs transition",
                      key === reportKey ? "border-gold/20 bg-gold/10 text-gold" : "border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white",
                    )}
                  >
                    {index + 1}. {reportTitle(key, language)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {mainContent ? (
            <article className="min-w-0 surface p-5 md:p-6">
              <div className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">
                {progressUnconfirmed ? t("lastConfirmedProgress") : showingProcess ? t("visibleProcess") : reportKey ? reportTitle(reportKey, language) : t("currentReport")}
              </div>
              <Suspense fallback={<p role="status" className="text-sm text-zinc-400">{language === "zh" ? "正在加载内容…" : "Loading content…"}</p>}>
                <ReportMarkdown content={mainContent} />
              </Suspense>
            </article>
          ) : (
            <div className="surface p-5 text-sm leading-6 text-zinc-400">
              <div className="font-medium text-zinc-200">{t("processEmpty")}</div>
              <div className="mt-1 text-zinc-500">{t("processEmptyHint")}</div>
            </div>
          )}

          {agentLogs.length > 0 && (
            <section className="mt-5 surface p-5">
              <div className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">{t(progressUnconfirmed ? "lastConfirmedProgress" : "liveEvents")}</div>
              <Suspense fallback={<p role="status" className="text-sm text-zinc-400">{language === "zh" ? "正在加载事件…" : "Loading events…"}</p>}>
                <div className="space-y-3">
                  {agentLogs.map((log) => <AgentLogItem key={log.id} log={log} />)}
                </div>
              </Suspense>
            </section>
          )}
        </div>
      </aside>
    </dialog>,
    document.body,
  );
}

function AgentLogItem({ log }: { log: LogEntry }) {
  return (
    <div className="rounded-lg border border-zinc-900 bg-[#0c0e11] p-3">
      <div className="flex items-center justify-between gap-3 text-xs text-zinc-400">
        <span>{log.type}</span>
        <span>{log.timestamp}</span>
      </div>
      {log.type === "Data"
        ? <div className="mt-2 min-w-0"><ReportMarkdown content={log.message} components={{ img: () => null }} /></div>
        : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-300">{log.message}</p>}
    </div>
  );
}

function textValue(value: string | null | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function visibleProcessContent(task: AnalysisTask, agent: string) {
  const directReportKey = reportWorkflow.find((item) => item.agent === agent)?.key;
  const directReport = directReportKey ? textValue(task.reportSections[directReportKey]) : "";
  if (directReport) return directReport;

  const latestAgentLog = task.logs.find((log) => log.agent === agent && log.type !== "Tool");
  if (latestAgentLog?.message.trim()) {
    return latestAgentLog.message.trim();
  }

  return "";
}
