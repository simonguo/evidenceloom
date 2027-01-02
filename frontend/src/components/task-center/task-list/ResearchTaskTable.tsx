"use client";

import { useTrackingOptional } from "@/features/tracking/TrackingProvider";
import { useLayoutEffect, useMemo, useRef } from "react";
import { ArrowUpRight, BookmarkCheck } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { analystOptions, type AnalysisTask, type SystemLanguage } from "@/lib/types";
import { formatDateTime, localizedDecision, taskDetailHref } from "../utils";
import { StatusPill } from "../components/StatusPill";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { workspaceOpenLabel } from "./research-workspace";
import { useTaskPagination } from "./useTaskPagination";
import { ResearchTaskPagination } from "./ResearchTaskPagination";
import { inputLabels } from "@/features/research-readiness/lib/input-state";
import { workspaceConclusion } from "./workspace-conclusion";

type Props = {
  tasks: AnalysisTask[];
  filterKey?: string;
  language: SystemLanguage;
  status: (task: AnalysisTask) => TaskDisplayStatus;
  getQueuePosition: (taskId: string) => number | null;
  onOpen: (href: string) => void;
  onPrefetch: (href: string) => void;
};

export function ResearchTaskTable({ tasks, filterKey = "", language, status, getQueuePosition, onOpen, onPrefetch }: Props) {
  const t = createTranslator(language);
  const { page, pageCount, pageSize, visibleTasks, setPage } = useTaskPagination(tasks, filterKey);
  const tracking = useTrackingOptional();
  const tracked = useMemo(() => new Map(tracking?.rows.map(row => [row.plan.taskId, row])), [tracking?.rows]);
  const region = useRef<HTMLDivElement>(null);
  const focusPage = useRef(false);
  useLayoutEffect(() => {
    if (!focusPage.current) return;
    focusPage.current = false;
    region.current?.focus({ preventScroll: true });
    region.current?.scrollIntoView?.({ block: "start" });
  }, [page]);
  const onPageChange = (next: number) => {
    if (next === page || next < 0 || next >= pageCount) return;
    focusPage.current = true; setPage(next);
  };
  const pagination = { page, pageCount, pageSize, total: tasks.length, language, onPageChange };
  return (
    <>
      <ResearchTaskPagination {...pagination} position="top" />
      <div ref={region} role="region" aria-label={t("workspaceResearchLibrary")} tabIndex={0} className="scroll-mt-44 overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300 lg:scroll-mt-28">
        <table className="block w-full border-collapse md:table md:table-fixed">
          <caption className="sr-only">{t("workspaceLibraryHint")}</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-zinc-800 bg-white/[0.025] text-left text-xs text-zinc-400">
              <th scope="col" className="w-[29%] px-5 py-3 font-medium">{t("workspaceInstrument")}</th>
              <th scope="col" className="w-[20%] px-4 py-3 font-medium">{t("status")}</th>
              <th scope="col" className="px-4 py-3 font-medium">{t("workspaceResearchScope")}</th>
              <th scope="col" className="px-4 py-3 font-medium">{t("workspaceLatestConclusion")}</th>
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {visibleTasks.map(task => {
              const href = taskDetailHref(task.id), current = status(task);
              const position = current === "queued" ? getQueuePosition(task.id) : null;
              const action = t(workspaceOpenLabel(task, current));
              const row = tracked.get(task.id);
              const trackingLabel = row?.task && (row.plan.paused ? (language === "zh" ? "跟踪已暂停" : "Tracking paused") : (language === "zh" ? "已跟踪" : "Tracked"));
              const conclusion = workspaceConclusion(task, current);
              const scope = task.analysts.flatMap(key => { const option = analystOptions.find(item => item.key === key); return option ? [t(option.labelKey)] : []; }).join(" · ");
              return (
                <tr key={task.id} data-task-id={task.id} role="link" tabIndex={0}
                  aria-label={t("workspaceOpenRow", { ticker: task.ticker, date: task.analysisDate, action, status: t(current) }) + (trackingLabel ? ` · ${trackingLabel}` : "")}
                  className="group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-white/[0.08] p-4 transition-colors last:border-b-0 hover:bg-white/[0.025] md:table-row md:p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300"
                  onPointerEnter={() => onPrefetch(href)} onFocus={() => onPrefetch(href)} onClick={() => onOpen(href)}
                  onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(href); } }}>
                  <td className="break-words align-middle md:px-5 md:py-4">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="break-all font-semibold text-zinc-100">{task.ticker}</span>
                      {trackingLabel && <span title={trackingLabel} className={row?.plan.paused ? "text-zinc-400" : "text-gold"}>
                        <BookmarkCheck aria-hidden="true" className="inline size-3.5" />
                      </span>}
                      {task.instrumentName && <div className="text-[13px] text-zinc-300">{task.instrumentName}</div>}
                    </div>
                    <div className="mt-2 text-xs text-zinc-400">{t("workspaceResearchDate")}: <time dateTime={task.analysisDate}>{task.analysisDate}</time></div>
                    {task.origin === "demo" && <div className="mt-1 text-xs text-amber-200">{t("fictionalDemoBadge")}</div>}
                    <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-gold group-hover:underline">{action}<ArrowUpRight className="size-3.5" aria-hidden="true" /></div>
                  </td>
                  <td className="max-w-36 align-middle md:px-4 md:py-4">
                    <div className="flex flex-col items-start gap-2">
                      <StatusPill status={task.status} taskId={task.id} />
                      {position !== null && Number.isSafeInteger(position) && position > 0 && <span className="text-xs text-amber-200">{t("queuePosition", { position })}</span>}
                      {task.error && <p className="line-clamp-2 max-w-56 break-words text-xs text-rose-300">{task.error}</p>}
                    </div>
                  </td>
                  <td className="col-span-2 align-middle text-[13px] leading-6 text-zinc-300 md:px-4 md:py-4">{scope || t("workspaceScopeNotSelected")}</td>
                  <td className="col-span-2 break-words align-middle max-md:border-t max-md:border-white/10 max-md:pt-3 md:px-4 md:py-4">
                    <div className={conclusion ? "text-sm font-semibold text-zinc-100" : "text-sm text-zinc-400"}>{conclusion ? localizedDecision(conclusion.decision, language) || t("workspaceReviewConclusion") : t("noResultYet")}</div>
                    {conclusion?.source === "saved" && <p className="mt-1 text-xs text-gold">{t("workspaceSavedJudgment")} · {conclusion.ticker} · {conclusion.date
                      ? <time dateTime={conclusion.date}>{conclusion.date}</time> : t("workspaceDateUnknown")}</p>}
                    {conclusion?.source === "current" && <p className="mt-1 text-xs text-zinc-400">{t("workspaceCurrentJudgment")}</p>}
                    {conclusion && conclusion.inputs !== "ready" && conclusion.inputs !== "unknown" && (
                      <p className="mt-1 text-xs text-amber-300">{inputLabels[conclusion.inputs][language === "zh" ? 0 : 1]}</p>
                    )}
                    <div className="mt-1.5 text-xs tabular-nums text-zinc-400">{t("updated")} · {formatDateTime(task.updatedAt, language)}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ResearchTaskPagination {...pagination} position="bottom" />
    </>
  );
}
