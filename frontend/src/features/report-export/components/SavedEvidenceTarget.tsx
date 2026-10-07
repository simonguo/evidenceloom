"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { useEvidenceVerification } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { navigateSavedEvidence, type SavedReportCitations } from "../lib/saved-report-citations";

export type SavedEvidenceRequest = { version: ReportVersion; citations: SavedReportCitations; recordId: string };

/** Wait for this version's verification before following a deferred reference. */
export function SavedEvidenceTarget({ request, language }: { request: SavedEvidenceRequest; language: SystemLanguage }) {
  const { version, citations, recordId } = request;
  const { check, bundle } = useEvidenceVerification(version.evidenceBundle, version.evidenceValidation, version.reportSections);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const handled = useRef<SavedEvidenceRequest | undefined>(undefined);
  const available = bundle?.run_id === version.runId && bundle?.instrument === version.task.ticker
    && bundle?.analysis_date === version.task.analysisDate && bundle.records.some(record => record.id === recordId);
  useLayoutEffect(() => {
    if (handled.current === request) return;
    if (check.status === "checking") {
      statusRef.current?.focus();
      statusRef.current?.scrollIntoView?.({ block: "nearest" });
      return;
    }
    handled.current = request;
    if (available) navigateSavedEvidence(citations, recordId, document);
    else statusRef.current?.focus();
  }, [check.status, request, available, citations, recordId]);
  if (available) return null;
  const zh = language === "zh";
  return <p ref={statusRef} tabIndex={-1} role="status" className="rounded-md border border-amber-900/60 p-3 text-sm text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
    {check.status === "checking" ? (zh ? "正在核对这条引用的来源…" : "Checking this reference…")
      : (zh ? "这条引用的来源无法核对，请勿仅凭它作出判断。" : "This reference cannot be checked. Do not rely on it alone for a decision.")}
  </p>;
}
