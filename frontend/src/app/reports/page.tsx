"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowRightLeft, ArrowUpRight, BookOpen, CircleAlert, FileText, Plus } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { useTaskCenter } from "@/components/task-center/context";
import { localizedDecision, reportHref } from "@/components/task-center/utils";
import { matchesInstrument } from "@/components/task-center/task-list/research-workspace";
import { ResearchTaskPagination } from "@/components/task-center/task-list/ResearchTaskPagination";
import { TaskListFilters } from "@/components/task-center/task-list/TaskListFilters";
import type { DecisionFilter } from "@/components/task-center/task-list/useTaskFilters";
import { useTaskPagination } from "@/components/task-center/task-list/useTaskPagination";
import { savedReportScopeLabel } from "@/components/task-center/decision-report/research-scope";
import { inputLabels } from "@/features/research-readiness/lib/input-state";
import { archiveRows } from "./archive";

export default function ReportsPage() {
  const { sortedTasks, settings, hydrated } = useTaskCenter();
  const language = settings.systemLanguage;
  const t = createTranslator(language);
  const zh = language === "zh";
  const [query, setQuery] = useState("");
  const [decision, setDecision] = useState<DecisionFilter>("all");
  const [focus, setFocus] = useState<"all" | "review" | "changes">("all");
  const reviewOnly = focus === "review";
  const list = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => archiveRows(sortedTasks), [sortedTasks]);
  const search = query.trim().toLowerCase();
  const results = useMemo(() => rows.filter(row =>
    (!reviewOnly || row.review) && (focus !== "changes" || row.previousDecision) && matchesInstrument(row.version.task, search)
    && (decision === "all" || (decision === "none" ? !row.decision : decision === row.decision.toLowerCase()))
  ), [rows, search, decision, reviewOnly, focus]);
  const { page, pageSize, pageCount, visibleTasks, setPage } = useTaskPagination(results, JSON.stringify([search, decision, focus]));
  const title = zh ? "报告库" : "Reports";
  const savedAt = useMemo(() => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }), [zh]);

  return <section aria-label={title} className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">{zh ? "按保存时间排列，打开任一版本，复核当时的判断和证据。" : "Newest saves first. Open a version to review the original judgment and evidence."}</p>
      </div>
      <Link href="/tasks/new" className="vercel-button" prefetch={false}><Plus className="size-4" />{t("workspaceStartResearch")}</Link>
    </div>
    {!hydrated ? <div aria-busy="true" className="surface h-64 motion-safe:animate-pulse" /> : !rows.length ? (
      <div className="surface flex flex-col items-center justify-center gap-3 px-5 py-16 text-center">
        <BookOpen className="size-8 text-gold" />
        <h2 className="text-lg font-medium">{zh ? "暂无已保存的报告" : "No saved reports yet"}</h2>
        <p className="text-sm text-zinc-400">{zh ? "完成研究后，报告版本会保存在这里。也可以先从工作台打开虚构示例。" : "Completed research appears here. You can also open the fictional example from your workspace."}</p>
        <Link href="/" className="vercel-button-secondary mt-2">{t("workspace")}</Link>
      </div>
    ) : <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {([
            ["review", CircleAlert, zh ? "只看待复核" : "Needs review"],
            ["changes", ArrowRightLeft, zh ? "评级变化" : "Rating changes"],
          ] as const).map(([key, Icon, label]) => (
            <button key={key} type="button" aria-pressed={focus === key} onClick={() => setFocus(focus === key ? "all" : key)}
              className="flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[13px] text-zinc-300 hover:bg-white/5 aria-pressed:border-gold/40 aria-pressed:bg-gold/10 aria-pressed:text-gold">
              <Icon className="size-4" />{label}
            </button>
          ))}
          <span className="text-xs tabular-nums text-zinc-400" aria-live="polite">{zh ? `共 ${results.length} 个版本` : results.length === 1 ? "1 version" : `${results.length} versions`}</span>
        </div>
        <TaskListFilters query={query} decisionFilter={decision} language={language} onQueryChange={setQuery} onDecisionChange={setDecision} />
      </div>
      {reviewOnly && <p className="text-[13px] text-zinc-400">{zh ? "包含缺少明确评级、暂不判断、证据不足或输入校验异常的版本。" : "Includes missing or withheld ratings, insufficient evidence and flagged input checks."}</p>}
      {focus === "changes" && <p className="text-[13px] text-zinc-400">{zh ? "对比同一任务中同一标的的相邻版本。仅显示两版均有明确评级的变化。" : "Changes between consecutive versions of the same task and instrument with explicit ratings in both."}</p>}
      <div ref={list} tabIndex={-1} className="surface overflow-hidden focus:outline-none">
        <div className="hidden grid-cols-[1fr_1.2fr_1fr_18px] gap-3 border-b border-white/[0.08] bg-white/[0.025] px-5 py-3 text-xs text-zinc-400 md:grid lg:grid-cols-[1fr_1.2fr_1fr_1fr_18px]">
          <span>{zh ? "标的与版本" : "Instrument and version"}</span>
          <span>{t("workspaceResearchDate")}</span>
          <span>{zh ? "当时评级与输入检查" : "Original rating and input checks"}</span>
          <span className="hidden lg:block">{zh ? "保存时间" : "Saved at"}</span>
        </div>
        {visibleTasks.map(({ taskId, demo, version, decision, previousDecision, inputs, review, saved }) => (
          <Link key={JSON.stringify([taskId, version.id])} href={reportHref(taskId, version.id)} prefetch={false}
            className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.08] px-5 py-5 transition-colors last:border-0 hover:bg-white/[0.03] focus-visible:-outline-offset-2 md:grid-cols-[minmax(0,1fr)_1.2fr_1fr_18px] lg:grid-cols-[minmax(0,1fr)_1.2fr_1fr_1fr_18px]">
            <div>
              <div className="flex items-center gap-2"><FileText className="size-4 shrink-0 text-gold" />
                <strong className="truncate">{version.task.ticker}</strong>
                <span className="rounded bg-white/5 px-2 py-0.5 text-xs text-zinc-400">v{version.versionNumber}</span>
              </div>
              <div className="mt-1.5 truncate text-[13px] text-zinc-400">{demo ? t("fictionalDemoBadge") : version.task.instrumentName}</div>
            </div>
            <div className="col-span-2 row-start-2 md:col-span-1 md:row-auto">
              <span className="mr-2 text-xs text-zinc-400 md:hidden">{t("workspaceResearchDate")}</span>
              <time className="text-sm tabular-nums" dateTime={version.task.analysisDate} title={t("workspaceResearchDate")}>{version.task.analysisDate || t("workspaceDateUnknown")}</time>
              <div className="mt-1 text-xs leading-5 text-zinc-400">{savedReportScopeLabel(version, language)}</div>
            </div>
            <div className="col-span-2 md:col-span-1">
              <div className="text-sm font-medium">
                {previousDecision && <span className="text-zinc-400">{localizedDecision(previousDecision, language)} <span className="mx-1 text-gold">→</span> </span>}
                {localizedDecision(decision, language) || t("noDecision")}
              </div>
              <div className={`mt-1 text-xs leading-5 ${review ? "text-gold" : "text-zinc-400"}`}>{inputLabels[inputs][zh ? 0 : 1]}</div>
            </div>
            <div className="col-span-2 text-xs tabular-nums text-zinc-400 md:col-span-3 lg:col-span-1 lg:text-[13px]">
              <span className="mr-2 lg:hidden">{zh ? "保存时间" : "Saved at"}</span>
              <time dateTime={version.createdAt}>{saved ? savedAt.format(saved) : "—"}</time>
            </div>
            <ArrowUpRight className="col-start-2 row-start-1 size-[18px] text-zinc-400 group-hover:text-gold md:col-auto md:row-auto" />
          </Link>
        ))}
        {!results.length && <div className="flex flex-col items-center gap-3 p-10 text-sm text-zinc-400">
          {zh ? "没有匹配的报告" : "No matching reports"}
          <button type="button" className="text-gold hover:underline" onClick={() => { setQuery(""); setDecision("all"); setFocus("all"); }}>
            {zh ? "清除筛选" : "Clear filters"}
          </button>
        </div>}
        <ResearchTaskPagination page={page} pageCount={pageCount} pageSize={pageSize} total={results.length} language={language} position="bottom"
          onPageChange={next => { setPage(next); list.current?.focus({ preventScroll: true }); list.current?.scrollIntoView({ block: "start" }); }} />
      </div>
    </>}
  </section>;
}
