"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { DecisionSource } from "@/features/evidence/components/DecisionSource";
import type { SavedReportCitations } from "../lib/saved-report-citations";

export type SavedSourceRequest = { version: ReportVersion; citations: SavedReportCitations; recordId: string; trigger: HTMLAnchorElement };

/** The enclosing scope verifies the selected version before its source is shown. */
export function SavedReportSource({ request, language, onClose }: {
  request: SavedSourceRequest; language: SystemLanguage; onClose: () => void;
}) {
  const { version, citations, recordId } = request;
  const panel = useRef<HTMLElement>(null);
  const zh = language === "zh";
  useLayoutEffect(() => {
    panel.current?.focus();
    panel.current?.scrollIntoView?.({ block: "nearest" });
  }, [request]);
  return <aside ref={panel} id={`${citations.targets.get(recordId)}:reading`} tabIndex={-1} aria-label={zh ? "引用来源" : "Referenced source"}
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); onClose(); } }}
    className="scroll-mt-24 rounded-lg border border-sky-900/70 bg-sky-950/10 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
    <div className="mb-3 flex items-center justify-between gap-3">
      <h4 className="text-sm font-medium text-sky-200">{zh ? "依据" : "Source"} {citations.numbers.get(recordId)}</h4>
      <button type="button" onClick={onClose} className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white">{zh ? "关闭来源" : "Close source"}</button>
    </div>
    <DecisionSource key={recordId} task={{ ...version.task, runId: version.runId, reportSections: version.reportSections,
      evidenceBundle: version.evidenceBundle, evidenceValidation: version.evidenceValidation }} recordId={recordId} language={language} />
  </aside>;
}
