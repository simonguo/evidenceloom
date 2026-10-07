import type { EvidenceBundle } from "@/features/evidence/types";

export type SavedReportCitations = {
  scopeId: string;
  targets: ReadonlyMap<string, string>;
  numbers: ReadonlyMap<string, number>;
};

export type SavedEvidenceNavigation = (citations: SavedReportCitations, recordId: string, trigger: HTMLAnchorElement) => void;

export function savedEvidenceScope(taskId: string, versionId: string): string {
  return `saved-report-evidence:${encodeURIComponent(JSON.stringify([taskId, versionId]))}`;
}

export { reportEvidenceHref as savedEvidenceHref, remarkReportCitations as remarkSavedReportCitations } from "@/features/evidence/lib/report-citations";

/** Target addresses and reading numbers; this mapping does not verify evidence. */
export function savedReportCitations(taskId: string, versionId: string, bundle: EvidenceBundle): SavedReportCitations {
  const scopeId = savedEvidenceScope(taskId, versionId);
  return {
    scopeId,
    targets: new Map(bundle.records.map(({ id }) => [id, `${scopeId}:${id}`] as const)),
    numbers: new Map(bundle.records.map(({ id }, index) => [id, index + 1] as const)),
  };
}

export function navigateSavedEvidence(citations: SavedReportCitations, recordId: string, document: Document): boolean {
  const targetId = citations.targets.get(recordId);
  if (!targetId) return false;
  const scope = document.getElementById(citations.scopeId);
  const target = document.getElementById(targetId);
  if (!scope || scope.dataset.evidenceScope !== citations.scopeId || !target || !scope.contains(target)
    || target.tagName !== "DETAILS" || target.dataset.evidenceRecordId !== recordId || !target.isConnected) return false;
  for (let ancestor: HTMLElement | null = target; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.tagName === "DETAILS") (ancestor as HTMLDetailsElement).open = true;
  }
  target.focus();
  target.scrollIntoView?.({ block: "nearest" });
  return true;
}
