"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IdentityInspector } from "@/features/source-identity/components/IdentityInspector";
import { ArrowLeft, FileText, Loader2 } from "lucide-react";
import { SavedReportToolsMenu, savedReportTools, type SavedReportView } from "./SavedReportToolsMenu";
import { SavedReportHeader } from "./SavedReportHeader";
import type { AnalysisTask, GlobalSettings, SystemLanguage } from "@/lib/types";
import { NumericReviewPanel } from "@/features/numeric-review/components/NumericReviewPanel";
import type { NumericReview } from "@/features/numeric-review/types";
import type { ReviewAttachment } from "@/features/memory/types";
import { ReadinessInspector } from "@/features/research-readiness/components/ReadinessInspector";
import { MemoryInspector } from "@/features/memory/components/MemoryInspector";
import { useEvaluationReview } from "@/features/memory/hooks/useEvaluationReview";
import { useReportExport } from "../hooks/useReportExport";
import { OutputQualityPanel } from "@/features/output-quality/components/OutputQualityPanel";
import { ReportVersionPreview } from "./ReportVersionPreview";
import { EvidenceInspector } from "@/features/evidence/components/EvidenceInspector";
import { ReportVersionComparison } from "./ReportVersionComparison";
import { savedEvidenceScope, type SavedEvidenceNavigation } from "../lib/saved-report-citations";
import { EvidenceVerificationScope } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { SavedReportSource, type SavedSourceRequest } from "./SavedReportSource";
import { SavedReportMetadata } from "./SavedReportMetadata";

export function ReportVersionsPanel({
  task,
  language,
  settings,
  onReviews,
  onNumericReviews,
  beginReview,
}: {
  task: AnalysisTask;
  language: SystemLanguage;
  settings?: GlobalSettings;
  onNumericReviews?: (taskId: string, versionId: string, reviews: NumericReview[], action?: unknown) => Promise<void>;
  onReviews?: (taskId: string, versionId: string, reviews: ReviewAttachment[], action?: unknown) => Promise<void>;
  beginReview?: (task: AnalysisTask, versionId: string) => unknown;
}) {
  const {
    versions,
    selectedVersion,
    setSelectedVersionId,
    exporting,
    message,
    exportVersion,
  } = useReportExport(task, language);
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
  const captureReview = beginReview && selectedVersion ? () => beginReview(task, selectedVersion.id) : undefined;
  const saveReviews = onReviews ? captureReview ? (versionId: string, attachments: ReviewAttachment[], action?: unknown) => onReviews(task.id, versionId, attachments, action)
    : (versionId: string, attachments: ReviewAttachment[]) => onReviews(task.id, versionId, attachments) : undefined;
  const review = useEvaluationReview(selectedVersion, language, settings, saveReviews, captureReview);

  return (
    <section id="saved-report-versions" aria-label={zh ? "报告历史" : "Report history"} tabIndex={-1} className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950/50 p-5 sm:p-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
      {!selectedVersion && <p className="text-sm text-zinc-400">{zh ? "选择报告日期，查看当时的结论与研究。" : "Choose a report date to review its conclusion and research."}</p>}
      {selectedVersion ? (
        <EvidenceVerificationScope bundle={selectedVersion.evidenceBundle} invalid={selectedVersion.evidenceValidation} reports={selectedVersion.reportSections} enabled={checksOpen || numericOpen || Boolean(activeSource)}>
        <SavedReportHeader version={selectedVersion} versions={versions} language={language} exporting={exporting} onSelect={(id) => { setSourceRequest(undefined); setSelectedVersionId(id); }} onExport={(format) => void exportVersion(format)} actions={<SavedReportToolsMenu language={language} onSelect={changeView} />} />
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
          {checksOpen && <section id="selected-report-evidence" aria-label={zh ? "所选报告的技术详情" : "Technical details for the selected report"} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <VersionFact label={zh ? "版本 ID" : "Version ID"} value={selectedVersion.id} />
              <VersionFact label={zh ? "分析日期" : "Analysis Date"} value={selectedVersion.task.analysisDate} />
              <VersionFact label={zh ? "运行配置" : "Run Manifest"} value={selectedVersion.run
                ? `${selectedVersion.run.llmProvider} · ${selectedVersion.run.quickThinkLlm} / ${selectedVersion.run.deepThinkLlm}`
                : (zh ? "历史版本未记录" : "Not recorded for this historical version")} />
            </div>
            <SavedReportMetadata taskId={task.id} version={selectedVersion} language={language} />
            {selectedVersion.memoryBundle && onReviews && <ExportButton label={zh ? "读取保存的评估" : "Load saved evaluation"} icon={<FileText className="size-4" />} loading={review.loading} disabled={review.loading || Boolean(exporting) || Boolean(selectedVersion.memoryValidation)} onClick={() => void review.refresh()} />}
            <OutputQualityPanel quality={selectedVersion.outputQuality} language={language} />
            <EvidenceInspector key={`evidence:${selectedVersion.id}`} recordScope={savedEvidenceScope(task.id, selectedVersion.id)} bundle={selectedVersion.evidenceBundle} invalid={selectedVersion.evidenceValidation} reports={selectedVersion.reportSections} language={language} />
              <IdentityInspector key={`identity:${selectedVersion.id}`} snapshot={selectedVersion} language={language} />
              <ReadinessInspector snapshot={selectedVersion} language={language} />
              <MemoryInspector snapshot={selectedVersion} language={language} />
          </section>}

          {numericOpen && <section id="selected-report-review" aria-label={zh ? "所选版本的数值审阅" : "Numeric review for the selected version"} className="space-y-3">
            <NumericReviewPanel key={`numeric:${selectedVersion.id}`} taskId={task.id} version={selectedVersion} language={language} onSave={onNumericReviews} beginReview={captureReview} />
          </section>}
          {view === "comparison" && <section id="selected-report-comparison">
            <ReportVersionComparison taskId={task.id} reportVersions={task.reportVersions} language={language} initiallyOpen />
          </section>}
        </div>
        </EvidenceVerificationScope>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-zinc-800 p-4 text-sm text-zinc-500">
          {zh ? "暂无已保存报告版本" : "No saved report versions yet."}
        </div>
      )}
      {message && <p role="status" className="mt-3 break-words text-xs text-zinc-400">{message}</p>}
      {review.message && <p role="status" className="mt-3 break-words text-xs text-zinc-400">{review.message}</p>}
    </section>
  );
}

function ExportButton({
  label,
  icon,
  loading,
  disabled,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 items-center gap-2 rounded-md border border-zinc-800 px-3 text-sm text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {label}
    </button>
  );
}

function VersionFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-zinc-900 bg-zinc-950/50 p-3">
      <div className="text-xs text-zinc-600">{label}</div>
      <div className="mt-1 truncate text-sm text-zinc-300" title={value}>{value}</div>
    </div>
  );
}
