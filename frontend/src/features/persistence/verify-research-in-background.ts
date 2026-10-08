import type { AnalysisTask } from "@/lib/types";
import type { VerificationReply, VerificationRequest } from "./research-verification-protocol";
import { verifyResearchTasks } from "./verify-research-tasks";

export type ResearchVerificationResult = { tasks: AnalysisTask[]; execution: "worker" | "inline" };
const WORKER_TIMEOUT_MS = 30_000;

/** Capture before yielding; each hydration owns and disposes its own worker. */
export function verifyResearchInBackground(tasks: AnalysisTask[], signal?: AbortSignal, options?: { restoreRuntime?: boolean }): Promise<ResearchVerificationResult> {
  const restoredAt = options?.restoreRuntime ? new Date().toISOString() : undefined;
  return new Promise((resolve, reject) => {
    let captured = tasks;
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false, fallingBack = false;
    const disposeWorker = () => {
      if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
      if (!worker) return;
      worker.onmessage = null; worker.onerror = null; worker.onmessageerror = null;
      worker.terminate(); worker = undefined;
    };
    const finish = (result?: ResearchVerificationResult, error?: unknown) => {
      if (settled) return;
      settled = true; disposeWorker(); signal?.removeEventListener("abort", abort);
      if (result) resolve(result); else reject(error);
    };
    const abort = () => finish(undefined, new DOMException("Research verification cancelled.", "AbortError"));
    const fallback = () => {
      if (settled || fallingBack) return;
      fallingBack = true; disposeWorker();
      // The original verifier captures synchronously even without structuredClone.
      void verifyResearchTasks(captured, restoredAt).then(
        verified => finish({ tasks: verified, execution: "inline" }),
        error => finish(undefined, error),
      );
    };
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener("abort", abort, { once: true });
    if (!tasks.length || typeof Worker === "undefined" || typeof structuredClone === "undefined") { fallback(); return; }
    try {
      captured = structuredClone(tasks);
      worker = new Worker(new URL("./research-verification.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<VerificationReply>) => {
        if (settled || fallingBack) return;
        const reply = event.data;
        if (reply?.protocol !== 1 || reply.kind !== "verified" || !Array.isArray(reply.tasks)
          || reply.tasks.length !== captured.length || reply.tasks.some((task, index) => !task || task.id !== captured[index].id)) {
          fallback(); return;
        }
        finish({ tasks: reply.tasks, execution: "worker" });
      };
      worker.onerror = event => { event.preventDefault(); fallback(); };
      worker.onmessageerror = fallback;
      timer = setTimeout(fallback, WORKER_TIMEOUT_MS);
      worker.postMessage({ protocol: 1, kind: "verify", tasks: captured, restoredAt } satisfies VerificationRequest);
    } catch { fallback(); }
  });
}
