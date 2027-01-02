"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, FileText, Loader2, MoreHorizontal, Play, SlidersHorizontal, Square, Trash2, X } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { useTaskCenter } from "@/components/task-center/context";
import { TaskViewTabs } from "@/components/task-center/components/TaskViewTabs";
import { TaskReportHeading } from "@/components/task-center/components/TaskReportHeading";
import { TaskResearchWorkspace } from "./TaskResearchWorkspace";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";
import { useReportHistoryWarmup } from "@/features/report-export/hooks/useReportHistoryWarmup";
import { DeferredReportVersionsPanel as ReportVersionsPanel } from "@/features/report-export/components/DeferredReportVersionsPanel";
import { useTaskChart } from "@/components/charts/useTaskChart";
import { TaskChartPanel } from "@/components/charts/TaskChartPanel";
import { ReportReadingSession } from "@/features/report-export/hooks/ReportReadingSession";
import { selectedReportVersion } from "@/features/report-export/lib/selected-report";
import { TrackLink } from "@/features/tracking/TrackingLinks";

const TaskRunDetails = dynamic(() => import("@/components/task-center/components/TaskRunDetails").then((module) => module.TaskRunDetails));

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TaskDetailRouteContent />
    </Suspense>
  );
}

function TaskDetailRouteContent() {
  const searchParams = useSearchParams();
  const taskId = searchParams.get("id") ?? "";
  const versionId = searchParams.get("version") || undefined;
  return <TaskDetailPage key={JSON.stringify([taskId, versionId])} taskId={taskId} requestedVersion={versionId} />;
}

function TaskDetailPage({ taskId, requestedVersion }: { taskId: string; requestedVersion?: string }) {
  const router = useRouter();
  const { getTask, queueTask, cancelQueuedTask, getQueuePosition, stopRunningTask, runningTask, startingTask, cleanupFailedTask, retryCleanup, resultPendingTask, retryResult, nativeAnalysis, watchNativeAnalysis, retryNativeResult, stopNativeAnalysis, retryNativeCleanup, deleteTask, settings, hydrated, setActiveTaskId, saveEvaluationReviews, saveNumericReviews, beginReview, getTaskIdentity, getTaskDisplayStatus } = useTaskCenter();
  const t = createTranslator(settings.systemLanguage);
  const task = getTask(taskId);
  useReportHistoryWarmup(hydrated && Boolean(task?.reportVersions.length) && !requestedVersion);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTopTab, setActiveTopTab] = useState(requestedVersion ? "history" : "research");
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const technicalHeadingRef = useRef<HTMLHeadingElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pageMountedRef = useRef(false);
  const identity = task && getTaskIdentity ? getTaskIdentity(task) : taskId;
  const selectionRef = useRef({ taskId, identity });
  const deletionAttemptRef = useRef<{ selection: { taskId: string; identity: object | string | undefined } } | null>(null);
  const historyNavigationRef = useRef<typeof selectionRef.current | null>(null);
  if (selectionRef.current.taskId !== taskId || selectionRef.current.identity !== identity) selectionRef.current = { taskId, identity };
  const currentSelection = selectionRef.current;
  const chart = useTaskChart({ enabled: hydrated && Boolean(task) && task?.origin !== "demo" && activeTopTab === "chart",
    symbol: task?.ticker ?? "", date: task?.analysisDate ?? "", settings, identity });
  const [reportSelection, setReportSelection] = useState<{ scope: typeof currentSelection; versionId: string }>();
  const versionId = reportSelection?.scope === currentSelection ? reportSelection.versionId : requestedVersion;
  const selectedReport = useMemo(() => selectedReportVersion(task?.reportVersions ?? [], versionId), [task?.reportVersions, versionId]);
  const missingVersion = requestedVersion && versionId === requestedVersion && selectedReport?.id !== versionId;

  useEffect(() => {
    pageMountedRef.current = true;
    return () => { pageMountedRef.current = false; };
  }, []);

  useEffect(() => {
    setActiveTaskId(taskId);
    return () => setActiveTaskId("");
  }, [setActiveTaskId, taskId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    historyNavigationRef.current = null;
    setMenuOpen(false);
    setActiveTopTab(requestedVersion || window.location.hash === "#report-history" ? "history" : "research");
  }, [taskId, requestedVersion]);

  useEffect(() => {
    if (activeTopTab === "details") technicalHeadingRef.current?.focus();
  }, [activeTopTab]);

  if (!hydrated) {
    return (
      <section className="flex min-h-[30rem] items-center justify-center rounded-xl border border-zinc-900 bg-black p-8 text-center">
        <div>
          <Loader2 className="mx-auto size-10 animate-spin text-zinc-500" />
          <h2 className="mt-4 text-xl font-semibold text-white">{settings.systemLanguage === "zh" ? "正在加载任务…" : "Loading task…"}</h2>
          <p className="mt-2 text-sm text-zinc-500">{settings.systemLanguage === "zh" ? "正在从本地数据库恢复任务详情。" : "Restoring local task details."}</p>
        </div>
      </section>
    );
  }

  if (!task) {
    return (
      <section className="flex min-h-[30rem] items-center justify-center rounded-xl border border-zinc-900 bg-black p-8 text-center">
        <div>
          <FileText className="mx-auto size-10 text-zinc-600" />
          <h2 className="mt-4 text-xl font-semibold text-white">{t("taskMissing")}</h2>
          <p className="mt-2 text-sm text-zinc-500">{t("taskMissingHint")}</p>
          <Link href="/" className="vercel-button mt-5">{t("backToList")}</Link>
        </div>
      </section>
    );
  }

  const displayStatus = getTaskDisplayStatus?.(task) ?? task.status;
  const queuePosition = displayStatus === "queued" ? getQueuePosition(task.id) : null;
  const zh = settings.systemLanguage === "zh";
  const rerun = task.status !== "idle" || task.reportVersions.length > 0 || task.refreshData;
  const topTabs = [
    { key: "research", label: zh ? "研究过程" : "Research" },
    { key: "history", label: zh ? "报告历史" : "Report history" },
    ...(task.origin === "demo" ? [] : [{ key: "chart", label: zh ? "K 线图" : "Candles" }]),
    ...(activeTopTab === "details" ? [{ key: "details", label: zh ? "技术详情" : "Technical details" }] : []),
  ];
  const openHistory = (versionId?: string) => {
    if (versionId) setReportSelection({ scope: currentSelection, versionId });
    historyNavigationRef.current = selectionRef.current; setActiveTopTab("history");
  };
  const changeTab = (tab: string) => { historyNavigationRef.current = null; setActiveTopTab(tab); };

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <div className="workspace-container pb-2 pt-4">
        <TaskReportHeading task={task} language={settings.systemLanguage} queuePosition={queuePosition}>
            {!missingVersion && displayStatus !== "result_pending" && <TrackLink task={task} version={selectedReport} zh={zh} />}
            {task.origin === "demo" ? null : cleanupFailedTask?.id === task.id ? (
              <button type="button" onClick={() => { void retryCleanup(); }} className="vercel-button">{t("retryAnalysisCleanup")}</button>
            ) : resultPendingTask?.id === task.id ? (
              <button type="button" onClick={() => { void retryResult(); }} className="vercel-button">{t("retryAnalysisResult")}</button>
            ) : nativeAnalysis?.taskId === task.id && displayStatus === "cleanup_failed" ? (
              <button type="button" onClick={() => { void (nativeAnalysis.canRetryCleanup ? retryNativeCleanup() : stopNativeAnalysis()); }} className="vercel-button">{t("retryAnalysisCleanup")}</button>
            ) : nativeAnalysis?.taskId === task.id && displayStatus === "result_pending" ? (
              <button type="button" onClick={() => { void (nativeAnalysis.attached ? retryNativeResult() : watchNativeAnalysis()); }} className="vercel-button">{t("retryAnalysisResult")}</button>
            ) : displayStatus === "running" || displayStatus === "starting" || displayStatus === "stopping" || runningTask?.id === task.id || startingTask?.id === task.id ? (
              <button type="button" onClick={() => { if (nativeAnalysis?.taskId === task.id) void stopNativeAnalysis(); else stopRunningTask(); }} className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-transparent px-3 py-2 text-sm text-red-300 transition hover:border-zinc-600 hover:bg-red-950/40">
                <Square className="size-4" /> {t("stopTask")}
              </button>
            ) : task.status === "queued" ? (
              <button type="button" onClick={() => cancelQueuedTask(task.id, task)} className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-transparent px-3 py-2 text-sm text-amber-200 transition hover:border-zinc-600 hover:bg-amber-950/30">
                <X className="size-4" /> {t("cancelQueue")}
              </button>
            ) : (
              <button type="button" onClick={() => queueTask(task.id, task, rerun ? "latest" : undefined)}
                title={rerun ? (zh ? "使用最新数据从头分析" : "Start a new analysis with up-to-date data") : undefined}
                className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-transparent px-3 py-2 text-sm text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-900">
                <Play className="size-4" /> {rerun ? (zh ? "重新分析" : "Run again") : t("startAnalysis")}
              </button>
            )}
            <div className="relative" ref={menuRef} onKeyDown={(event) => {
              if (event.key === "Escape" && menuOpen) {
                event.preventDefault(); setMenuOpen(false); menuButtonRef.current?.focus();
              }
            }}>
              <button ref={menuButtonRef} type="button" aria-label={zh ? "更多任务操作" : "More task actions"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="inline-flex items-center justify-center rounded-md border border-zinc-800 bg-transparent p-2 text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-900">
                <MoreHorizontal className="size-5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 py-1 shadow-xl">
                  <button type="button" onClick={() => { setMenuOpen(false); changeTab("details"); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-zinc-300 transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300">
                    <SlidersHorizontal className="size-4" aria-hidden="true" /> {zh ? "技术详情" : "Technical details"}
                  </button>
                  <button type="button" onClick={async () => {
                    const selected = selectionRef.current;
                    if (deletionAttemptRef.current?.selection === selected) return;
                    const attempt = { selection: selected };
                    deletionAttemptRef.current = attempt;
                    try {
                      if (await deleteTask(task.id, task) && pageMountedRef.current && selectionRef.current === selected) {
                        setMenuOpen(false);
                        router.push("/");
                      }
                    } finally {
                      if (deletionAttemptRef.current === attempt) deletionAttemptRef.current = null;
                    }
                  }} disabled={task.status === "running"} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-300 transition hover:bg-red-950/40 disabled:cursor-not-allowed disabled:opacity-40">
                    <Trash2 className="size-4" /> {t("deleteTask")}
                  </button>
                </div>
              )}
            </div>
        </TaskReportHeading>
      </div>
        <div className="flex min-w-0 flex-1 flex-col" ref={tabsRef}>
          <ReportReadingSession identity={selectedReport} scope={currentSelection}>
          <TaskViewTabs items={topTabs} value={activeTopTab} label={zh ? "研究视图" : "Research views"} onChange={changeTab}>
          {activeTopTab === "research" ? (
            <TaskResearchWorkspace task={task} status={displayStatus} language={settings.systemLanguage} identity={identity}
              onHistory={openHistory} onDetails={() => changeTab("details")} />
          ) : activeTopTab === "history" && missingVersion ? (
            <div role="alert" className="surface mx-auto my-8 w-11/12 max-w-3xl p-6 text-center">
              <p>{zh ? "未找到指定的报告版本。" : "The requested report version is unavailable."}</p>
              <Link href="/reports" className="vercel-button-secondary mt-4">{zh ? "返回报告库" : "Back to reports"}</Link>
            </div>
          ) : activeTopTab === "history" ? (
            <div id="report-history" aria-label={zh ? "报告历史" : "Report history"} tabIndex={-1} ref={(node) => {
              if (node && historyNavigationRef.current === selectionRef.current) {
                historyNavigationRef.current = null; node.focus(); node.scrollIntoView?.({ block: "start" });
              }
            }} className="workspace-container my-5 scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"><Suspense fallback={<TaskPanelLoading label={zh ? "正在加载报告…" : "Loading reports…"} />}><ReportVersionsPanel task={task} language={settings.systemLanguage} settings={settings} onReviews={saveEvaluationReviews} onNumericReviews={saveNumericReviews} beginReview={beginReview} selection={{ versionId, onSelect: versionId => setReportSelection({ scope: currentSelection, versionId }) }} /></Suspense></div>
          ) : activeTopTab === "details" ? (
            <section className="mx-auto my-5 w-full max-w-6xl space-y-5 px-4 lg:px-6" aria-labelledby="task-technical-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 id="task-technical-heading" ref={technicalHeadingRef} tabIndex={-1} className="text-base font-semibold text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{zh ? "技术详情" : "Technical details"}</h3>
                <button type="button" onClick={() => { changeTab("research"); tabsRef.current?.querySelector("button")?.focus(); }} className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-sky-300 hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"><ArrowLeft className="size-4" aria-hidden="true" />{zh ? "返回研究过程" : "Back to research"}</button>
              </div>
              <Suspense fallback={<TaskPanelLoading label={zh ? "正在加载技术详情…" : "Loading technical details…"} />}><TaskRunDetails task={task} language={settings.systemLanguage} /></Suspense>
            </section>
          ) : (
            <div className="mx-auto my-5 w-full max-w-6xl px-4 lg:px-6">
              <TaskChartPanel chart={chart} date={task.analysisDate} language={settings.systemLanguage} />
            </div>
          )}
          </TaskViewTabs>
          </ReportReadingSession>
        </div>
    </section>
  );
}
