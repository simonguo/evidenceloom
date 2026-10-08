"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Columns2 } from "lucide-react";
import { SavedReportToolsMenu, savedReportTools, type SavedReportView } from "./SavedReportToolsMenu";
import { DeferredSavedReportTools } from "./DeferredSavedReportTools";
import { SavedReportHeader } from "./SavedReportHeader";
import type { AnalysisTask, GlobalSettings, SystemLanguage } from "@/lib/types";
import type { NumericReview } from "@/features/numeric-review/types";
import type { ReviewAttachment } from "@/features/memory/types";
import { useReportExport, type ReportVersionSelection } from "../hooks/useReportExport";
import { ReportVersionPreview } from "./ReportVersionPreview";
import { savedEvidenceScope, type SavedEvidenceNavigation } from "../lib/saved-report-citations";
import { EvidenceVerificationScope } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { SavedReportSource, type SavedSourceRequest } from "./SavedReportSource";
import { ReportReadingSession } from "../hooks/ReportReadingSession";

export function ReportVersionsPanel({
  task,
  language,
  settings,
  onReviews,
  onNumericReviews,
  beginReview,
  selection,
}: {
  task: AnalysisTask;
  language: SystemLanguage;
  settings?: GlobalSettings;
  onNumericReviews?: (taskId: string, versionId: string, reviews: NumericReview[], action?: unknown) => Promise<void>;
  onReviews?: (taskId: string, versionId: string, reviews: ReviewAttachment[], action?: unknown) => Promise<void>;
  beginReview?: (task: AnalysisTask, versionId: string) => unknown;
  selection?: ReportVersionSelection;
}) {
  const {
    versions,
    selectedVersion,
    setSelectedVersionId,
    exporting,
    message,
    exportVersion,
  } = useReportExport(task, language, selection);
  const zh = language === "zh";
  const previewRef = useRef<HTMLDetailsElement>(null);
  const toolHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusViewRef = useRef(false);
  const [view, setView] = useState<SavedReportView>("reading");
  const checksOpen = view === "technical";
  const numericOpen = view === "numeric";
  const activeTool = savedReportTools.find(tool => tool.view === view);
  useEffect(() => {
    if (!focusViewRef.current) return;
    focusViewRef.current = false;
    const target = view === "reading" ? previewRef.current : toolHeadingRef.current;
    target?.focus(); target?.scrollIntoView?.({ block: "nearest" });
  }, [view]);
  const [sourceRequest, setSourceRequest] = useState<SavedSourceRequest>();
  const activeSource = sourceRequest && selectedVersion && sourceRequest.version === selectedVersion
    && sourceRequest.citations.scopeId === savedEvidenceScope(task.id, selectedVersion.id) ? sourceRequest : undefined;
  const openEvidence = useCallback<SavedEvidenceNavigation>((citations, recordId, trigger) => {
    if (!selectedVersion || citations.scopeId !== savedEvidenceScope(task.id, selectedVersion.id)) return;
    setSourceRequest({ version: selectedVersion, citations, recordId, trigger });
  }, [task.id, selectedVersion]);
  const changeView = (next: SavedReportView) => {
    setSourceRequest(undefined);
    focusViewRef.current = true;
    if (next === view) {
      toolHeadingRef.current?.focus(); focusViewRef.current = false;
    }
    setView(next);
  };
  const closeSource = () => {
    setSourceRequest(undefined);
    if (activeSource?.trigger.isConnected) activeSource.trigger.focus();
  };

  return (
    <ReportReadingSession key={task.id} identity={selectedVersion}>
    <section id="saved-report-versions" aria-label={zh ? "报告历史" : "Report history"} tabIndex={-1} className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950/50 p-5 sm:p-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
      {!selectedVersion && <p className="text-sm text-zinc-400">{zh ? "选择报告日期，查看当时的结论与研究。" : "Choose a report date to review its conclusion and research."}</p>}
      {selectedVersion ? (
        <EvidenceVerificationScope bundle={selectedVersion.evidenceBundle} invalid={selectedVersion.evidenceValidation} reports={selectedVersion.reportSections} enabled={checksOpen || numericOpen || Boolean(activeSource)}>
        <SavedReportHeader version={selectedVersion} versions={versions} language={language} exporting={exporting} onSelect={(id) => { setSourceRequest(undefined); setSelectedVersionId(id); }} onExport={(format) => void exportVersion(format)} actions={<>
          {versions.length > 1 && view !== "comparison" && <button type="button" onClick={() => changeView("comparison")}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-700 px-3 text-sm text-zinc-200 hover:border-sky-600 hover:text-sky-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
            <Columns2 className="size-4" aria-hidden="true" />{zh ? "对比报告" : "Compare reports"}
          </button>}
          <SavedReportToolsMenu language={language} onSelect={changeView} />
        </>} />
        <div className="mt-4 space-y-5">
          {view === "reading" && <details open id="selected-report-body" key={`preview:${selectedVersion.id}`} ref={previewRef} tabIndex={-1} className="scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
            <summary className="cursor-pointer text-sm font-medium text-zinc-200 focus-visible:outline focus-visible:outline-offset-4">
              {selectedVersion.reportSections.final_trade_decision?.trim() ? (zh ? "结论与依据" : "Conclusion and reasoning") : (zh ? "已有研究" : "Available research")}
            </summary>
            <ReportVersionPreview version={selectedVersion} taskId={task.id} origin={task.origin} language={language} onNavigateEvidence={openEvidence} />
          </details>}

          {activeSource && <SavedReportSource request={activeSource} language={language} onClose={closeSource} />}

          {activeTool && <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 ref={toolHeadingRef} tabIndex={-1} className="text-base font-medium text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{activeTool[language]}</h4>
            <button type="button" onClick={() => changeView("reading")} className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-sky-300 hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"><ArrowLeft className="size-4" aria-hidden="true" />{zh ? "返回报告" : "Back to report"}</button>
          </div>}
          {view !== "reading" && <DeferredSavedReportTools task={task} version={selectedVersion} view={view} language={language} settings={settings} onReviews={onReviews} onNumericReviews={onNumericReviews} beginReview={beginReview} exporting={Boolean(exporting)} />}
        </div>
        </EvidenceVerificationScope>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-zinc-800 p-4 text-sm text-zinc-500">
          {zh ? "暂无已保存报告版本" : "No saved report versions yet."}
        </div>
      )}
      {message && <p role="status" className="mt-3 break-words text-xs text-zinc-400">{message}</p>}
    </section>
    </ReportReadingSession>
  );
}
