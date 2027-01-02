"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useMemo } from "react";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { useTaskCenter } from "@/components/task-center/context";
import { ResearchExample } from "@/components/task-center/task-list/ResearchExample";
import { TrackingSummary } from "@/features/tracking/TrackingLinks";
import { EmptyTasks } from "@/components/task-center/components/EmptyTasks";
import { TaskQueuePanel } from "@/components/task-center/queue/TaskQueuePanel";
import { TaskListFilters } from "@/components/task-center/task-list/TaskListFilters";
import { useTaskFilters } from "@/components/task-center/task-list/useTaskFilters";
import { ResearchWorkspaceHeader } from "@/components/task-center/task-list/ResearchWorkspaceHeader";
import { ResearchTaskTable } from "@/components/task-center/task-list/ResearchTaskTable";
import { workspaceSummary } from "@/components/task-center/task-list/research-workspace";

export default function Page() {
  const router = useRouter();
  const { settings, hydrated, sortedTasks, runningTask, startingTask, queuedTasks, cleanupFailedTask, cleanupRetrying, cleanupUnconfirmed, retryCleanup, resultPendingTask, resultRetrying, retryResult, stopping, getQueuePosition, stopRunningTask, cancelQueuedTask, moveQueuedTask, getTaskDisplayStatus } = useTaskCenter();
  const t = createTranslator(settings.systemLanguage);
  const displayStatus = useCallback((task: (typeof sortedTasks)[number]) => getTaskDisplayStatus?.(task) ?? task.status, [getTaskDisplayStatus]);
  const summary = useMemo(() => workspaceSummary(sortedTasks, displayStatus), [sortedTasks, displayStatus]);
  const zh = settings.systemLanguage === "zh";
  const loading = hydrated === false;
  const empty = !sortedTasks.length;
  const showExample = !loading && sortedTasks.every(task => task.origin === "demo");
  const { query, setQuery, decisionFilter, setDecisionFilter, filteredTasks, filterKey, statusFilter, setStatusFilter, reset } = useTaskFilters(sortedTasks, displayStatus);

  return (
    <div className="space-y-6 md:space-y-7">
      <ResearchWorkspaceHeader language={settings.systemLanguage} summary={summary} filter={statusFilter} onFilter={setStatusFilter}
        secondaryAction={!settings.apiKey && !settings.providerConfigured && (
          <Link href="/settings" prefetch={false} className="vercel-button-secondary min-h-10 bg-[#16191d]/80">
            <SlidersHorizontal className="size-4" />{zh ? "配置模型" : "Set up model"}
          </Link>
        )} />

      {(runningTask || startingTask || cleanupFailedTask || resultPendingTask || queuedTasks.length > 0) && (
        <TaskQueuePanel
          runningTask={runningTask}
          startingTask={startingTask}
          queuedTasks={queuedTasks}
          cleanupFailedTask={cleanupFailedTask}
          cleanupRetrying={cleanupRetrying}
          cleanupUnconfirmed={cleanupUnconfirmed}
          resultPendingTask={resultPendingTask}
          resultRetrying={resultRetrying}
          onRetryResult={() => { void retryResult(); }}
          stopping={stopping}
          onRetryCleanup={() => { void retryCleanup(); }}
          language={settings.systemLanguage}
          onStop={stopRunningTask}
          onCancel={cancelQueuedTask}
          onMove={moveQueuedTask}
        />
      )}

      <TrackingSummary zh={zh} canTrack={!loading && sortedTasks.some(task =>
        task.origin !== "demo" && task.assetType === "stock" && task.reportVersions?.length > 0)} />
      {showExample && <ResearchExample />}

      {loading ? <div aria-busy="true" className="surface h-60 motion-safe:animate-pulse" /> : (
        <section aria-labelledby="research-library-title">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <h2 id="research-library-title" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-white">
              {t("workspaceResearchLibrary")}
              <span aria-live="polite" className="rounded-md bg-white/[0.07] px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-400">
                <span aria-hidden="true">{filteredTasks.length}{filteredTasks.length !== sortedTasks.length && ` / ${sortedTasks.length}`}</span>
                <span className="sr-only">{t("filteredTasks", { count: filteredTasks.length, total: sortedTasks.length })}</span>
              </span>
            </h2>
            {!empty && <TaskListFilters query={query} decisionFilter={decisionFilter} language={settings.systemLanguage}
              onQueryChange={setQuery} onDecisionChange={setDecisionFilter} status={statusFilter} onStatusChange={setStatusFilter} />}
          </div>
          {empty ? <EmptyTasks /> : filteredTasks.length === 0 ? (
            <div className="surface flex min-h-48 flex-col items-center justify-center p-5 text-center">
              <SearchX className="size-7 text-zinc-500" />
              <div className="mt-3 text-sm text-zinc-300">{t("noMatchingTasks")}</div>
              <button onClick={reset} className="mt-2 text-sm text-gold hover:underline">{zh ? "清除筛选" : "Clear filters"}</button>
            </div>
          ) : (
            <div className="surface overflow-hidden">
              <ResearchTaskTable tasks={filteredTasks} filterKey={filterKey} language={settings.systemLanguage} status={displayStatus}
                getQueuePosition={getQueuePosition} onOpen={href => router.push(href)} onPrefetch={href => router.prefetch(href)} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
