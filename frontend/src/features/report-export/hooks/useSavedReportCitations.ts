"use client";

import { useMemo } from "react";
import type { ReportVersion } from "@/lib/types";
import { useEvidenceVerification } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { savedReportCitations, type SavedReportCitations } from "../lib/saved-report-citations";

export function useSavedReportCitations(taskId: string, version: ReportVersion, deferVerification = false): SavedReportCitations | undefined {
  const bundle = version.evidenceBundle;
  const reports = version.reportSections;
  const invalid = version.evidenceValidation;
  const versionId = version.id;
  const runId = version.runId;
  const ticker = version.task?.ticker;
  const analysisDate = version.task?.analysisDate;
  const { bundle: checked } = useEvidenceVerification(bundle, invalid, reports, !deferVerification);
  // Deferred numbers are navigation aids only. The destination verifies the
  // selected bundle and its report binding before revealing a source record.
  const targets = deferVerification && !invalid ? bundle : checked;
  return useMemo(() => taskId && versionId && targets && targets.run_id === runId
    && targets.instrument === ticker && targets.analysis_date === analysisDate
    && Array.isArray(targets.records) && targets.records.every(record => record && typeof record.id === "string" && /^ev-[a-f0-9]{32}$/.test(record.id))
    ? savedReportCitations(taskId, versionId, targets) : undefined,
  [taskId, versionId, runId, ticker, analysisDate, targets]);
}
