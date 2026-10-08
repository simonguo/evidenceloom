"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReportVersion } from "@/lib/types";
import type { ComparisonSelection } from "../comparison-types";
import { hasDuplicateVersionIds, hasSelectableVersionId, newestReportVersions, resolveComparisonSelection } from "../lib/comparison";

export function useReportComparison(taskId: string, reportVersions: readonly ReportVersion[], selectedVersionId?: string) {
  const versions = useMemo(() => newestReportVersions(reportVersions.filter(hasSelectableVersionId)), [reportVersions]);
  const unavailableIds = reportVersions.some((version) => !hasSelectableVersionId(version));
  const ambiguous = hasDuplicateVersionIds(versions);
  const [saved, setSaved] = useState<{ selectedVersionId?: string; selection: ComparisonSelection }>(() => ({
    selectedVersionId, selection: resolveComparisonSelection(taskId, ambiguous ? [] : versions, undefined, selectedVersionId),
  }));
  const selection = resolveComparisonSelection(taskId, versions, saved.selectedVersionId === selectedVersionId ? saved.selection : undefined, selectedVersionId);
  const { baselineId, targetId } = selection;

  useEffect(() => {
    if (ambiguous) return;
    setSaved(previous => previous.selectedVersionId === selectedVersionId && previous.selection.taskId === taskId
      && previous.selection.baselineId === baselineId && previous.selection.targetId === targetId
      ? previous : { selectedVersionId, selection: { taskId, baselineId, targetId } });
  }, [taskId, baselineId, targetId, selectedVersionId, ambiguous]);

  return {
    versions,
    ambiguous,
    unavailableIds,
    baseline: versions.find((version) => version.id === selection.baselineId),
    target: versions.find((version) => version.id === selection.targetId),
    baselineId: selection.baselineId,
    targetId: selection.targetId,
    selectBaseline: (id: string) => setSaved({ selectedVersionId, selection: { ...selection, baselineId: id } }),
    selectTarget: (id: string) => setSaved({ selectedVersionId, selection: { ...selection, targetId: id } }),
  };
}
