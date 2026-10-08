import type { AnalysisTask } from "@/lib/types";

/** Compare complete JSON values, never treating an ID or supplied hash as equality. */
function sameFrozenJson(previous: unknown, next: unknown): boolean {
  if (previous === null || typeof previous !== "object") return Object.is(previous, next);
  if (next === null || typeof next !== "object" || !Object.isFrozen(previous)
    || Array.isArray(previous) !== Array.isArray(next)) return false;
  const left = Object.keys(previous), right = Object.keys(next);
  if (left.length !== right.length) return false;
  return left.every((key, index) => key === right[index]
    && sameFrozenJson((previous as Record<string, unknown>)[key], (next as Record<string, unknown>)[key]));
}

/** Only store-owned, detached projections may share an unchanged frozen history. */
export function shareFrozenReportHistory(previous: AnalysisTask, next: AnalysisTask): AnalysisTask {
  if (previous.id !== next.id || !Object.isFrozen(previous) || !Object.isFrozen(next)
    || !Array.isArray(previous.reportVersions) || !Object.isFrozen(previous.reportVersions)
    || !Array.isArray(next.reportVersions)) return next;
  const versions = next.reportVersions.map((version, index) =>
    sameFrozenJson(previous.reportVersions[index], version) ? previous.reportVersions[index] : version);
  const reused = versions.some((version, index) => version !== next.reportVersions[index]);
  if (!reused) return next;
  const history = versions.length === previous.reportVersions.length
    && versions.every((version, index) => version === previous.reportVersions[index])
    ? previous.reportVersions : Object.freeze(versions);
  // A fresh root is essential: task action bindings identify causal revisions.
  return Object.freeze({ ...next, reportVersions: history }) as AnalysisTask;
}
