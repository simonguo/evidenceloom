import type { AnalysisTask } from "@/lib/types";
import { verifyTaskEvidence } from "@/features/evidence/lib/validation";
import { clone } from "@/features/memory/lib/guards";
import { verifyMemoryTasks } from "@/features/memory/lib/tasks";
import { verifyReadinessTasks } from "@/features/research-readiness/lib/validation";
import { verifyNumericTasks } from "@/features/numeric-review/lib/tasks";
import { verifyIdentityTasks } from "@/features/source-identity/lib/tasks";
import { normalizeTaskRuntimeState } from "./restore-task-runtime";
import { withPayloadChecks } from "./payload-checks";

/** Capture once before any await; logs are not inputs to research verification. */
export async function verifyResearchTasks(tasks: AnalysisTask[], restoredAt?: string): Promise<AnalysisTask[]> {
  return withPayloadChecks(() => verifyBatch(tasks, restoredAt));
}

async function verifyBatch(tasks: AnalysisTask[], restoredAt?: string): Promise<AnalysisTask[]> {
  const captured = clone(tasks);
  const research = captured.map(task => {
    const input = { ...task, logs: [] };
    return restoredAt === undefined ? input : normalizeTaskRuntimeState(input, restoredAt);
  });
  const evidence = await Promise.all(research.map(verifyTaskEvidence));
  const memory = await verifyMemoryTasks(evidence);
  const readiness = await verifyReadinessTasks(memory);
  const numeric = await verifyNumericTasks(readiness);
  const verified = await verifyIdentityTasks(numeric);
  return verified.map((task, index) => ({ ...task, logs: captured[index].logs }));
}
