import { ArrowUpRight, Loader2 } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { localizedDecision } from "../utils";
import { TaskTradingPlan } from "../decision-report/TaskTradingPlan";
import { DecisionReportBody } from "../decision-report/DecisionReportBody";
import { researchScopeLabel } from "../decision-report/research-scope";
import { incompleteDecision } from "../decision-report/incomplete-decision";
import { SavedReportResumeCard } from "../decision-report/SavedReportResumeCard";
import { selectedReportVersion } from "@/features/report-export/lib/selected-report";

export function TaskDecisionReport({ task, status, language, onHistory, onResearch }: {
  task: AnalysisTask; status: TaskDisplayStatus; language: SystemLanguage;
  onHistory: (versionId?: string) => void; onResearch: () => void;
}) {
  const zh = language === "zh";
  const finalReport = task.reportSections.final_trade_decision?.trim() ?? "";
  const complete = status === "completed" && Boolean(finalReport);
  const incomplete = incompleteDecision(status, language);
  const saved = !complete ? selectedReportVersion(task.reportVersions) : undefined;
  const decision = complete ? localizedDecision(task.decision, language) : "";
  return <section aria-label={zh ? "投资结论" : "Investment conclusion"} className="space-y-5">
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-xs font-medium text-sky-300">{zh ? "投资结论" : "Investment conclusion"}</p>
      <h3 className="text-2xl font-semibold tracking-tight text-white">
        {complete ? decision || (zh ? "决策已形成" : "Decision ready") : incomplete.title}
      </h3>
      </div>
      <p className="mt-2 text-sm text-zinc-400">{complete
        ? (zh ? `研究范围：${researchScopeLabel(task.analysts, language)} · 截至 ${task.analysisDate}` : `Research scope: ${researchScopeLabel(task.analysts, language)} · As of ${task.analysisDate}`)
        : incomplete.description}</p>
      {!complete && <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onResearch} className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{incomplete.busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{zh ? "查看研究过程" : "View research"}<ArrowUpRight className="size-4" aria-hidden="true" /></button>
      </div>}
      {complete && finalReport && <article aria-label={zh ? "决策理由与风险" : "Decision reasoning and risks"} className="mt-5 border-t border-zinc-800 pt-5">
        <DecisionReportBody task={task} language={language} />
      </article>}
    </div>
    {saved && <SavedReportResumeCard version={saved} language={language} onOpen={onHistory} />}
    {complete && task.reportSections.trader_investment_plan?.trim() && <TaskTradingPlan key={task.id} content={task.reportSections.trader_investment_plan} language={language} />}
  </section>;
}
