"use client";

import { FileText, Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import type { ReportVersion } from "@/lib/types";
import type { ReportVersionsPanel } from "./ReportVersionsPanel";
import type { SavedReportView } from "./SavedReportToolsMenu";
import type { ReviewAttachment } from "@/features/memory/types";
import { useEvaluationReview } from "@/features/memory/hooks/useEvaluationReview";
import { savedEvidenceScope } from "../lib/saved-report-citations";
import { IdentityInspector } from "@/features/source-identity/components/IdentityInspector";
import { NumericReviewPanel } from "@/features/numeric-review/components/NumericReviewPanel";
import { ReadinessInspector } from "@/features/research-readiness/components/ReadinessInspector";
import { MemoryInspector } from "@/features/memory/components/MemoryInspector";
import { OutputQualityPanel } from "@/features/output-quality/components/OutputQualityPanel";
import { EvidenceInspector } from "@/features/evidence/components/EvidenceInspector";
import { ReportVersionComparison } from "./ReportVersionComparison";
import { SavedReportMetadata } from "./SavedReportMetadata";

export type SavedReportToolsProps = ComponentProps<typeof ReportVersionsPanel> & {
  version: ReportVersion; view: Exclude<SavedReportView, "reading">; exporting: boolean;
};

export function SavedReportToolsContent({ task, version: selectedVersion, view, language, settings, onReviews, onNumericReviews, beginReview, exporting }: SavedReportToolsProps) {
  const zh = language === "zh", checksOpen = view === "technical", numericOpen = view === "numeric";
  const captureReview = beginReview && selectedVersion ? () => beginReview(task, selectedVersion.id) : undefined;
  const saveReviews = onReviews ? captureReview ? (versionId: string, attachments: ReviewAttachment[], action?: unknown) => onReviews(task.id, versionId, attachments, action)
    : (versionId: string, attachments: ReviewAttachment[]) => onReviews(task.id, versionId, attachments) : undefined;
  const review = useEvaluationReview(selectedVersion, language, settings, saveReviews, captureReview);
  return <>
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
      <ReportVersionComparison taskId={task.id} reportVersions={task.reportVersions} selectedVersionId={selectedVersion.id} language={language} initiallyOpen />
    </section>}
    {review.message && <p role="status" className="mt-3 break-words text-xs text-zinc-400">{review.message}</p>}
  </>;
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
