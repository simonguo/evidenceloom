import { ArrowUpRight, FileText, Loader2 } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { localizedDecision } from "../utils";
import { ReportMarkdown } from "./ReportMarkdown";
import { DecisionReportBody } from "../decision-report/DecisionReportBody";
import { researchScopeLabel } from "../decision-report/research-scope";

export function TaskDecisionReport({ task, status, language, onHistory, onResearch }: {
  task: AnalysisTask; status: TaskDisplayStatus; language: SystemLanguage;
  onHistory: () => void; onResearch: () => void;
}) {
  const zh = language === "zh";
  const finalReport = task.reportSections.final_trade_decision?.trim() ?? "";
  const complete = status === "completed" && Boolean(finalReport);
  const working = ["running", "starting", "stopping", "queued"].includes(status);
  const decision = complete ? localizedDecision(task.decision, language) : "";
  return <section aria-label={zh ? "投资结论" : "Investment conclusion"} className="space-y-5">
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-xs font-medium text-sky-300">{zh ? "投资结论" : "Investment conclusion"}</p>
      <h3 className="text-2xl font-semibold tracking-tight text-white">
        {complete ? decision || (zh ? "决策已形成" : "Decision ready") : working ? (zh ? "分析进行中" : "Analysis in progress") : (zh ? "本次尚未形成完整结论" : "No complete conclusion for this run")}
      </h3>
      </div>
      <p className="mt-2 text-sm text-zinc-400">{complete
        ? (zh ? `研究范围：${researchScopeLabel(task.analysts, language)} · 截至 ${task.analysisDate}` : `Research scope: ${researchScopeLabel(task.analysts, language)} · As of ${task.analysisDate}`)
        : working ? (zh ? "完成后将在这里展示结论与决策理由。" : "The conclusion and reasoning will appear here when the analysis finishes.")
          : (zh ? "可以查看已有研究，或打开上一份已保存的报告。" : "Review the available research or open a previously saved report.")}</p>
      {!complete && <div className="mt-5 flex flex-wrap gap-2">
        {task.reportVersions.length > 0 && <button type="button" onClick={onHistory} className="vercel-button"><FileText className="size-4" aria-hidden="true" />{zh ? "查看已保存报告" : "View saved reports"}</button>}
        <button type="button" onClick={onResearch} className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-500">{working && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{zh ? "查看研究过程" : "View research"}<ArrowUpRight className="size-4" aria-hidden="true" /></button>
      </div>}
      {complete && finalReport && <article aria-label={zh ? "决策理由与风险" : "Decision reasoning and risks"} className="mt-5 border-t border-zinc-800 pt-5">
        <DecisionReportBody task={task} language={language} />
      </article>}
    </div>
    {complete && task.reportSections.trader_investment_plan?.trim() && <details className="rounded-xl border border-zinc-800 p-5">
      <summary className="cursor-pointer text-sm font-medium text-zinc-200">{zh ? "交易计划" : "Trading plan"}</summary>
      <div className="mt-5"><ReportMarkdown content={task.reportSections.trader_investment_plan} /></div>
    </details>}
  </section>;
}
