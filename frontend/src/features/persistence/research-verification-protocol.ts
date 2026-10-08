import type { AnalysisTask } from "@/lib/types";
import { verifyResearchTasks } from "./verify-research-tasks";

export type VerificationRequest = { protocol: 1; kind: "verify"; tasks: AnalysisTask[]; restoredAt?: string };
export type VerificationReply = { protocol: 1; kind: "verified"; tasks: AnalysisTask[] }
  | { protocol: 1; kind: "failed" };

/** The worker runs the same whole-batch verifier, including cross-task conflicts. */
export async function verifyResearchRequest(request: VerificationRequest): Promise<VerificationReply> {
  try {
    if (request?.protocol !== 1 || request.kind !== "verify" || !Array.isArray(request.tasks)) throw new Error();
    if (request.restoredAt !== undefined && (typeof request.restoredAt !== "string" || !Number.isFinite(Date.parse(request.restoredAt)))) throw new Error();
    return { protocol: 1, kind: "verified", tasks: await verifyResearchTasks(request.tasks, request.restoredAt) };
  } catch {
    // A failed worker response carries no report text or exception payload.
    return { protocol: 1, kind: "failed" };
  }
}
