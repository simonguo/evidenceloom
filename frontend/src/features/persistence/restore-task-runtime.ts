import type { AgentStatus, AnalysisTask } from "@/lib/types";
import { resolveTaskDecision } from "@/components/task-center/decisions";
import { ensureLegacyReportVersion } from "@/features/report-export/lib/versioning";
import { normalizeTaskOutputQuality } from "@/features/output-quality/lib/quality";
import { normalizeTaskEvidence } from "@/features/evidence/lib/validation";
import { normalizeMemoryTaskFields } from "@/features/memory/lib/validation";
import { normalizeReadinessTaskFields } from "@/features/research-readiness/lib/validation";
import { normalizeNumericTaskFields } from "@/features/numeric-review/lib/tasks";
import { normalizeIdentityTaskFields } from "@/features/source-identity/lib/tasks";

export function finalizeAgentStatuses(agentStatuses: Record<string, AgentStatus>) {
  return Object.fromEntries(
    Object.entries(agentStatuses).map(([agent, status]) => [agent, status === "in_progress" ? "error" : status]),
  ) as Record<string, AgentStatus>;
}

export function normalizeTaskRuntimeState(task: AnalysisTask, restoredAt?: string): AnalysisTask {
  const decision = resolveTaskDecision(task.decision, task.reportSections?.final_trade_decision);
  const normalizedTask = normalizeIdentityTaskFields(normalizeNumericTaskFields(normalizeReadinessTaskFields(normalizeMemoryTaskFields(normalizeTaskEvidence(normalizeTaskOutputQuality({
    ...task,
    origin: task.origin ?? "analysis",
    reportVersions: task.reportVersions ?? [],
    queuedAt: task.queuedAt ?? "",
    queueOrder: Number.isFinite(task.queueOrder) ? task.queueOrder : null,
    decision,
  }))))));
  if (normalizedTask.status === "running") {
    return ensureLegacyReportVersion({
      ...normalizedTask,
      status: "stopped",
      updatedAt: restoredAt ?? new Date().toISOString(),
      agentStatuses: finalizeAgentStatuses(normalizedTask.agentStatuses),
    });
  }
  if (normalizedTask.status === "error") {
    return ensureLegacyReportVersion({
      ...normalizedTask,
      agentStatuses: finalizeAgentStatuses(normalizedTask.agentStatuses),
    });
  }
  return ensureLegacyReportVersion(normalizedTask);
}
