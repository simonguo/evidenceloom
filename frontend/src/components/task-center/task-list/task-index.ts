import type { AnalysisTask } from "@/lib/types";

/** Derived from one React task snapshot; never used as persistence authority. */
export function buildTaskIndex(tasks: readonly AnalysisTask[]) {
  const byId = new Map<string, AnalysisTask>();
  const dated = tasks.map(task => {
    // Match Array.find's first-owner behavior even for malformed duplicate IDs.
    if (!byId.has(task.id)) byId.set(task.id, task);
    return { task, updatedAt: Date.parse(task.updatedAt) };
  });
  // Keep the existing stable-sort treatment of equal or unparseable dates.
  dated.sort((a, b) => b.updatedAt - a.updatedAt);
  return { byId, sortedTasks: dated.map(entry => entry.task) };
}
