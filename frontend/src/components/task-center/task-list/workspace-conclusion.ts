import type { AnalysisTask } from "@/lib/types";
import { selectedReportVersion } from "@/features/report-export/lib/selected-report";
import { inputState } from "@/features/research-readiness/lib/input-state";
import { normalizeRating } from "../decisions";
import type { TaskDisplayStatus } from "../queue/task-display-status";

/** Match the decision page: unconfirmed current output cannot become a recommendation. */
export function workspaceConclusion(task: AnalysisTask, status: TaskDisplayStatus) {
  if (status === "completed" && task.reportSections.final_trade_decision?.trim()) {
    return { source: "current" as const, inputs: inputState(task), decision: normalizeRating(task.decision), ticker: task.ticker, date: task.analysisDate };
  }
  const saved = selectedReportVersion(task.reportVersions);
  if (!saved?.reportSections.final_trade_decision?.trim()) return undefined;
  return { source: "saved" as const, inputs: inputState(saved), decision: normalizeRating(saved.decision), ticker: saved.task.ticker, date: saved.task.analysisDate };
}
