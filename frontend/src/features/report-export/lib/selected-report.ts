import type { ReportVersion } from "@/lib/types";

/** Resolve selection without sorting or preparing report content. */
export function selectedReportVersion(versions: readonly ReportVersion[], selectedId?: string) {
  const selected = selectedId === undefined ? undefined : versions.find(version => version.id === selectedId);
  if (selected) return selected;
  return versions.reduce<ReportVersion | undefined>((latest, version) =>
    !latest || version.versionNumber > latest.versionNumber ? version : latest, undefined);
}
