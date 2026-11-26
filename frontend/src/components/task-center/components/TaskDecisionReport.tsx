import { ArrowUpRight, Loader2 } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { formatDuration } from "../utils";
import { TaskTradingPlan } from "../decision-report/TaskTradingPlan";
import { DecisionReportBody } from "../decision-report/DecisionReportBody";
import { researchScopeLabel } from "../decision-report/research-scope";
import { taskConclusion } from "../decision-report/conclusion";
import { SavedReportResumeCard } from "../decision-report/SavedReportResumeCard";
import { ReviewResearchReports } from "../decision-report/ReviewResearchReports";
import { selectedReportVersion } from "@/features/report-export/lib/selected-report";

export function TaskDecisionReport({ task, status, language, onHistory, onResearch }: {
  task: AnalysisTask; status: TaskDisplayStatus; language: SystemLanguage;
  onHistory: (versionId?: string) => void; onResearch: () => void;
}) {
  const zh = language === "zh";
  const { complete, review, incomplete, title } = taskConclusion(task, status, language);
  const saved = !complete ? selectedReportVersion(task.reportVersions) : undefined;
  return <section aria-label={zh ? "投资结论" : "Investment conclusion"} className="space-y-5">
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black p-5 sm:p-6">
      <h3 className={`text-2xl font-semibold tracking-tight ${review ? "text-amber-200" : "text-white"}`}>{title}</h3>
      <p className="mt-2 text-sm text-zinc-400">{complete
        ? (zh ? `研究范围：${researchScopeLabel(task.analysts, language)} · 截至 ${task.analysisDate}` : `Research scope: ${researchScopeLabel(task.analysts, language)} · As of ${task.analysisDate}`)
        : incomplete.description}</p>
      {complete && task.stats.elapsedSeconds > 0 && <p className="mt-1.5 text-xs tabular-nums text-zinc-400">
        {zh
          ? `本轮耗时 ${formatDuration(task.stats.elapsedSeconds)} · 模型调用 ${task.stats.llmCalls} 次 · 数据工具 ${task.stats.toolCalls} 次`
          : `Run time ${formatDuration(task.stats.elapsedSeconds)} · ${task.stats.llmCalls} model calls · ${task.stats.toolCalls} data tool calls`}
      </p>}
      {!complete && <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onResearch} className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{incomplete.busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{zh ? "查看研究过程" : "View research"}<ArrowUpRight className="size-4" aria-hidden="true" /></button>
      </div>}
      {complete && <article aria-label={zh ? "决策理由与风险" : "Decision reasoning and risks"} className="mt-5 border-t border-zinc-800 pt-5">
        <DecisionReportBody task={task} language={language} />
      </article>}
      {complete && review && <ReviewResearchReports key={task.id} task={task} language={language} />}
    </div>
    {saved && <SavedReportResumeCard version={saved} language={language} onOpen={onHistory} />}
    {complete && !review && task.reportSections.trader_investment_plan?.trim() && <TaskTradingPlan key={task.id} content={task.reportSections.trader_investment_plan} language={language} />}
  </section>;
}
