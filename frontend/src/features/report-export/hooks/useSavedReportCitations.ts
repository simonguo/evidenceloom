"use client";

import { useMemo } from "react";
import type { ReportVersion } from "@/lib/types";
import { useEvidenceVerification } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { savedReportCitations, type SavedReportCitations } from "../lib/saved-report-citations";

export function useSavedReportCitations(taskId: string, version: ReportVersion): SavedReportCitations | undefined {
  const bundle = version.evidenceBundle;
  const reports = version.reportSections;
  const invalid = version.evidenceValidation;
  const versionId = version.id;
  const runId = version.runId;
  const ticker = version.task?.ticker;
  const analysisDate = version.task?.analysisDate;
  const { bundle: checked } = useEvidenceVerification(bundle, invalid, reports);
  return useMemo(() => taskId && versionId && checked && checked.run_id === runId
    && checked.instrument === ticker && checked.analysis_date === analysisDate
    ? savedReportCitations(taskId, versionId, checked) : undefined,
  [taskId, versionId, runId, ticker, analysisDate, checked]);
}
