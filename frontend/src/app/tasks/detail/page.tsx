"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Loader2, MoreHorizontal, Play, SlidersHorizontal, Square, Trash2, X } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { getRuntimeAdapter } from "@/lib/runtime";
import { agentTeams, type OhlcvBar } from "@/lib/types";
import { useTaskCenter } from "@/components/task-center/context";
import { AgentTeamCard } from "@/components/task-center/components/AgentTeamCard";
import { AgentProcessDrawer } from "@/components/task-center/components/AgentProcessDrawer";
import { Panel } from "@/components/task-center/components/Panel";
import { SegmentedControl } from "@/components/task-center/components/SegmentedControl";
import { TaskReportHeading } from "@/components/task-center/components/TaskReportHeading";
import { TaskDecisionReport } from "@/components/task-center/components/TaskDecisionReport";
import { TaskPanelLoading } from "@/components/task-center/components/TaskPanelLoading";
import { useReportHistoryWarmup, warmReportHistory } from "@/features/report-export/hooks/useReportHistoryWarmup";
import { DeferredReportVersionsPanel as ReportVersionsPanel } from "@/features/report-export/components/DeferredReportVersionsPanel";

const TaskRunDetails = dynamic(() => import("@/components/task-center/components/TaskRunDetails").then((module) => module.TaskRunDetails));

const CandlestickChart = dynamic(
  () => import("@/components/charts/CandlestickChart").then((module) => module.CandlestickChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[360px] items-center justify-center rounded-lg border border-zinc-900 bg-zinc-950 text-sm text-zinc-500">
        <Loader2 className="mr-2 size-4 animate-spin" /> 正在加载图表…
      </div>
    ),
  },
);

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
  return <TaskDetailPage key={taskId} taskId={taskId} />;
}

function TaskDetailPage({ taskId }: { taskId: string }) {
  const router = useRouter();
  const { getTask, queueTask, cancelQueuedTask, getQueuePosition, stopRunningTask, runningTask, startingTask, cleanupFailedTask, retryCleanup, resultPendingTask, retryResult, nativeAnalysis, watchNativeAnalysis, retryNativeResult, stopNativeAnalysis, retryNativeCleanup, deleteTask, settings, hydrated, setActiveTaskId, saveEvaluationReviews, saveNumericReviews, beginReview, getTaskIdentity, getTaskDisplayStatus } = useTaskCenter();
  const t = createTranslator(settings.systemLanguage);
  const task = getTask(taskId);
  useReportHistoryWarmup(hydrated && Boolean(task));
  const [menuOpen, setMenuOpen] = useState(false);
  const [chartData, setChartData] = useState<OhlcvBar[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState("");
  const [activeTopTab, setActiveTopTab] = useState("overview");
  const [reportDrawerOpen, setReportDrawerOpen] = useState(false);
  const [drawerAgent, setDrawerAgent] = useState("");
  const [mounted, setMounted] = useState(false);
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
  const [reportSelection, setReportSelection] = useState<{ scope: typeof currentSelection; versionId: string }>();
  const activeReports = Object.entries(task?.reportSections ?? {}).filter(([, content]) => Boolean(content));

  useEffect(() => {
    pageMountedRef.current = true;
    setMounted(true);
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
    if (!task || task.origin === "demo" || activeTopTab !== "chart") return;
    let cancelled = false;
    let timeoutId: number | undefined;
    setChartLoading(false);
    setChartError("");
    setChartData([]);

    timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      setChartLoading(true);
      getRuntimeAdapter()
        .loadOhlcvChartData(task.ticker, task.analysisDate, settings)
        .then((bars) => {
          if (!cancelled) setChartData(bars);
        })
        .catch((error) => {
          if (!cancelled) setChartError(error instanceof Error ? error.message : String(error));
        })
        .finally(() => {
          if (!cancelled) setChartLoading(false);
        });
    }, 500);

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [activeTopTab, task?.origin, task?.ticker, task?.analysisDate, settings]);

  useEffect(() => {
    historyNavigationRef.current = null;
    setMenuOpen(false);
    setActiveTopTab(window.location.hash === "#report-history" ? "history" : "overview");
  }, [taskId]);

  useEffect(() => {
    if (activeTopTab === "details") technicalHeadingRef.current?.focus();
  }, [activeTopTab]);

  useEffect(() => {
    if (!reportDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [reportDrawerOpen]);

  if (!hydrated) {
    return (
      <section className="flex min-h-[30rem] items-center justify-center rounded-xl border border-zinc-900 bg-black p-8 text-center">
        <div>
          <Loader2 className="mx-auto size-10 animate-spin text-zinc-500" />
          <h2 className="mt-4 text-xl font-semibold text-white">正在加载任务…</h2>
          <p className="mt-2 text-sm text-zinc-500">正在从本地数据库恢复任务详情。</p>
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

  const visibleTeams = agentTeams
    .map((team) => ({ ...team, agents: team.agents.filter((agent) => agent in task.agentStatuses) }))
    .filter((team) => team.agents.length > 0);
  const displayStatus = getTaskDisplayStatus?.(task) ?? task.status;
  const queuePosition = displayStatus === "queued" ? getQueuePosition(task.id) : null;
  const zh = settings.systemLanguage === "zh";
  const topTabs = [
    { key: "overview", label: zh ? "决策" : "Decision" },
    { key: "research", label: zh ? "研究过程" : "Research" },
    { key: "history", label: zh ? "报告历史" : "Report history" },
    ...(task.origin === "demo" ? [] : [{ key: "chart", label: zh ? "K 线图" : "Candles" }]),
  ];
  const openAgentDrawer = (agent: string) => {
    setDrawerAgent(agent);
    setReportDrawerOpen(true);
  };
  const openHistory = () => { historyNavigationRef.current = selectionRef.current; setActiveTopTab("history"); };
  const changeTab = (tab: string) => { historyNavigationRef.current = null; setActiveTopTab(tab); };

  const reportDrawer = reportDrawerOpen && drawerAgent && mounted
    ? (
      <AgentProcessDrawer
        task={task}
        taskStatus={displayStatus}
        agent={drawerAgent}
        activeReports={activeReports}
        language={settings.systemLanguage}
        onSelectAgent={setDrawerAgent}
        onClose={() => setReportDrawerOpen(false)}
      />
    )
    : null;

  return (
    <div className="space-y-6">
      <section>
        <TaskReportHeading task={task} language={settings.systemLanguage} queuePosition={queuePosition}>
            {task.reportVersions.length > 0 && (
              <a href="#report-history" onPointerEnter={warmReportHistory} onFocus={warmReportHistory} onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault(); openHistory();
              }} className="inline-flex items-center gap-2 rounded-md border border-sky-800 px-3 py-2 text-sm text-sky-200 transition hover:border-sky-500 hover:bg-sky-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
                <FileText className="size-4" aria-hidden="true" />
                {settings.systemLanguage === "zh" ? "查看已存报告" : "View saved reports"}
              </a>
            )}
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
              <button type="button" onClick={() => queueTask(task.id, task)} className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-transparent px-3 py-2 text-sm text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-900">
                <Play className="size-4" /> {t("addToQueue")}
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
        <div className="mt-4">
          <div ref={tabsRef} className="border-b border-zinc-800 pb-3"><SegmentedControl items={topTabs} value={activeTopTab} onChange={changeTab} /></div>
          {activeTopTab === "overview" ? (
            <div className="mt-5"><TaskDecisionReport task={task} status={displayStatus} language={settings.systemLanguage} onHistory={openHistory} onResearch={() => changeTab("research")} /></div>
          ) : activeTopTab === "history" ? (
            <div id="report-history" aria-label={zh ? "报告历史" : "Report history"} tabIndex={-1} ref={(node) => {
              if (node && historyNavigationRef.current === selectionRef.current) {
                historyNavigationRef.current = null; node.focus(); node.scrollIntoView?.({ block: "start" });
              }
            }} className="mt-5 scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"><Suspense fallback={<TaskPanelLoading label={zh ? "正在加载报告…" : "Loading reports…"} />}><ReportVersionsPanel task={task} language={settings.systemLanguage} settings={settings} onReviews={saveEvaluationReviews} onNumericReviews={saveNumericReviews} beginReview={beginReview} selection={{ versionId: reportSelection?.scope === currentSelection ? reportSelection.versionId : undefined, onSelect: versionId => setReportSelection({ scope: currentSelection, versionId }) }} /></Suspense></div>
          ) : activeTopTab === "details" ? (
            <section className="mt-5 space-y-5" aria-labelledby="task-technical-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 id="task-technical-heading" ref={technicalHeadingRef} tabIndex={-1} className="text-base font-semibold text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{zh ? "技术详情" : "Technical details"}</h3>
                <button type="button" onClick={() => { changeTab("overview"); tabsRef.current?.querySelector("button")?.focus(); }} className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-sky-300 hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"><ArrowLeft className="size-4" aria-hidden="true" />{zh ? "返回决策" : "Back to decision"}</button>
              </div>
              <Suspense fallback={<TaskPanelLoading label={zh ? "正在加载技术详情…" : "Loading technical details…"} />}><TaskRunDetails task={task} language={settings.systemLanguage} /></Suspense>
            </section>
          ) : activeTopTab === "research" ? (
            <div className="mt-5"><Panel title={t("agentProgressReports")}>
              {(displayStatus === "result_pending" || displayStatus === "cleanup_failed") && <p role="status" className="mb-5 rounded-lg border border-amber-900/70 bg-amber-950/20 px-4 py-3 text-sm text-amber-200">{t("agentProgressUnconfirmed")}</p>}
              {visibleTeams.length === 0 && activeReports.length === 0 ? <p className="text-sm text-zinc-500">{t("workflowEmpty")}</p> : <div className="grid gap-4 lg:grid-cols-2">{visibleTeams.map((team) => <AgentTeamCard key={team.team} team={team.team} agents={team.agents} statuses={task.agentStatuses} taskStatus={displayStatus} activeReports={activeReports.map(([key]) => key)} activeAgent={drawerAgent} language={settings.systemLanguage} onSelectAgent={openAgentDrawer} />)}</div>}
            </Panel></div>
          ) : (
            <div className="mt-5">
              {chartLoading ? (
                <div className="flex h-[360px] items-center justify-center rounded-lg border border-zinc-900 bg-zinc-950 text-sm text-zinc-500">
                  <Loader2 className="mr-2 size-4 animate-spin" /> 正在加载 K 线数据…
                </div>
              ) : chartError ? (
                <div className="rounded-lg border border-amber-900/50 bg-amber-950/20 p-4 text-sm leading-6 text-amber-200">
                  暂时无法加载 K 线图：{chartError}
                </div>
              ) : chartData.length === 0 ? (
                <div className="rounded-lg border border-zinc-900 bg-zinc-950/50 p-4 text-sm text-zinc-500">
                  暂无可展示的 K 线数据。
                </div>
              ) : (
                <CandlestickChart data={chartData} />
              )}
            </div>
          )}
        </div>
      </section>

      {reportDrawer}
    </div>
  );
}
