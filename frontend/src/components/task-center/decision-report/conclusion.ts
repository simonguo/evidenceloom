import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { localizedDecision } from "../utils";
import { incompleteDecision } from "./incomplete-decision";

export function taskConclusion(task: AnalysisTask, status: TaskDisplayStatus, language: SystemLanguage) {
  const complete = status === "completed" && Boolean(task.reportSections.final_trade_decision?.trim());
  const review = complete && task.decision.trim().toUpperCase() === "REVIEW";
  const incomplete = incompleteDecision(status, language);
  const title = complete
    ? localizedDecision(task.decision, language) || (language === "zh" ? "决策已形成" : "Decision ready")
    : incomplete.title;
  return { complete, review, incomplete, title };
}
