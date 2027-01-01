import { normalizeRating } from "@/components/task-center/decisions";
import { inputState } from "@/features/research-readiness/lib/input-state";
import type { AnalysisTask, ReportVersion } from "@/lib/types";

function judgment(version: ReportVersion) {
  return version.reportSections.final_trade_decision?.trim() ? normalizeRating(version.decision) : "";
}

function taskRows(task: AnalysisTask) {
  // Compare adjacent saved versions of one instrument, never two unrelated runs.
  const versions = new Map(task.reportVersions.map(version => [version.versionNumber, version]));
  return task.reportVersions.map(version => {
    const decision = judgment(version);
    const inputs = inputState(version);
    const review = decision === "REVIEW" || !decision || (inputs !== "ready" && inputs !== "unknown");
    const previous = versions.get(version.versionNumber - 1);
    const previousDecision = previous && previous.task.ticker === version.task.ticker && previous.task.assetType === version.task.assetType
      ? judgment(previous) : "";
    const changed = Boolean(decision && previousDecision && previousDecision !== decision
      && decision !== "REVIEW" && previousDecision !== "REVIEW");
    return {
      taskId: task.id, demo: task.origin === "demo", version, decision, inputs, review,
      previousDecision: changed ? previousDecision : undefined, saved: Date.parse(version.createdAt) || 0,
    };
  });
}

export function archiveRows(tasks: readonly AnalysisTask[]) {
  return tasks.flatMap(taskRows).sort((a, b) => b.saved - a.saved || b.version.versionNumber - a.version.versionNumber);
}
