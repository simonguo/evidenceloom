import type { ReportDocument } from "../types";
import { normalizeRating } from "@/components/task-center/decisions";
import { localizedDecision } from "@/components/task-center/utils";
import { savedReportScopeLabel } from "@/components/task-center/decision-report/research-scope";

/** Reorder complete sections for reading; never summarize or rewrite saved prose. */
export function exportReading(document: ReportDocument) {
  const { version, language } = document;
  const zh = language === "zh";
  const hasConclusion = Boolean(version.reportSections.final_trade_decision?.trim());
  const rating = normalizeRating(version.decision);
  return {
    judgmentLabel: zh ? "当时的研究判断" : "Research judgment at the time",
    judgment: !hasConclusion ? (zh ? "未保存最终结论" : "No final conclusion saved")
      : rating ? localizedDecision(rating, language) : (zh ? "查看结论与依据" : "Review conclusion and reasoning"),
    facts: [
      [zh ? "研究日期" : "Research date", version.task.analysisDate || (zh ? "未记录" : "Not recorded")],
      [zh ? "研究范围" : "Research scope", savedReportScopeLabel(version, language)],
      [zh ? "生成于" : "Generated", version.createdAt || (zh ? "未记录" : "Not recorded")],
    ],
    sections: [...document.sections.filter(section => section.id === "risk-and-portfolio"),
      ...document.sections.filter(section => section.id !== "risk-and-portfolio")],
    recordTitle: zh ? "报告记录" : "Report record",
    contentsLabel: zh ? "报告目录" : "Report contents",
  };
}
