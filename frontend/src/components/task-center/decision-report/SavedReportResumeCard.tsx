import { FileText, ArrowRight } from "lucide-react";
import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { localizedDecision } from "../utils";

export function SavedReportResumeCard({ version, language, onOpen }: {
  version: ReportVersion; language: SystemLanguage; onOpen: (versionId: string) => void;
}) {
  const zh = language === "zh";
  const hasConclusion = Boolean(version.reportSections.final_trade_decision?.trim());
  const conclusion = hasConclusion
    ? localizedDecision(version.decision, language) || (zh ? "查看已保存结论" : "Review saved conclusion")
    : (zh ? "未保存最终结论" : "No final conclusion saved");
  return <section aria-label={zh ? "最近保存的报告" : "Latest saved report"} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/50 p-5">
    <div className="min-w-0">
      <p className="text-xs text-zinc-400">{zh ? "最近保存的报告" : "Latest saved report"} · v{version.versionNumber}</p>
      <p className="mt-2 text-sm text-zinc-200">{zh ? "当时的研究判断：" : "Research judgment at the time: "}<span className="font-medium">{conclusion}</span></p>
      <p className="mt-1 break-words text-xs text-zinc-500">{version.task.ticker} · {zh ? "研究日期" : "Research date"} {version.task.analysisDate
        ? <time dateTime={version.task.analysisDate}>{version.task.analysisDate}</time>
        : (zh ? "未记录" : "Not recorded")}</p>
    </div>
    <button type="button" onClick={() => onOpen(version.id)} className="inline-flex items-center gap-2 rounded-md border border-sky-800 px-3 py-2 text-sm text-sky-200 hover:border-sky-500 hover:bg-sky-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
      <FileText className="size-4" aria-hidden="true" />{zh ? "查看这份报告" : "Read this report"}<ArrowRight className="size-4" aria-hidden="true" />
    </button>
  </section>;
}
