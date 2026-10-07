"use client";

import { useMemo, useState } from "react";
import type { ReportVersion, SystemLanguage, TaskOrigin } from "@/lib/types";
import { ReportMarkdown } from "@/components/task-center/components/ReportMarkdown";
import { buildReportMetadata, buildReportPreview } from "../lib/report-document";
import { useSavedReportCitations } from "../hooks/useSavedReportCitations";
import { navigateSavedEvidence, remarkSavedReportCitations, savedEvidenceHref } from "../lib/saved-report-citations";
import type { SavedEvidenceNavigation, SavedReportCitations } from "../lib/saved-report-citations";
import { decisionReportPlugins } from "@/components/task-center/decision-report/decision-first-markdown";
import { DecisionReportReading } from "@/components/task-center/decision-report/DecisionReportReading";
import { createTranslator } from "@/lib/i18n";
import { compactNumber, formatDuration } from "@/components/task-center/utils";

export function ReportVersionPreview({
  version, taskId, origin, language, onNavigateEvidence,
}: {
  version: ReportVersion;
  taskId: string;
  origin: TaskOrigin;
  language: SystemLanguage;
  onNavigateEvidence?: SavedEvidenceNavigation;
}) {
  const [metadataOpen, setMetadataOpen] = useState(false);
  const document = useMemo(() => buildReportPreview(version, origin, language), [origin, version, language]);
  const metadata = useMemo(() => {
    if (!metadataOpen) return [];
    const t = createTranslator(language);
    return [
      [t("llm"), String(version.stats.llmCalls)],
      [t("tools"), String(version.stats.toolCalls)],
      [t("tokens"), `${compactNumber(version.stats.tokensIn)}↑ ${compactNumber(version.stats.tokensOut)}↓`],
      [t("elapsed"), formatDuration(version.stats.elapsedSeconds)],
      ...buildReportMetadata(taskId, version, language),
    ];
  }, [metadataOpen, taskId, version, language]);
  const citations = useSavedReportCitations(taskId, version, Boolean(onNavigateEvidence));
  const primary = document.sections.find((section) => section.id === "risk-and-portfolio") ?? document.sections[0];
  return (
    <div className="mt-4 space-y-5" aria-label={language === "zh" ? `报告版本 v${version.versionNumber} 预览` : `Report version v${version.versionNumber} preview`}>
      {document.fictionalNotice && <p className="rounded-md border border-amber-800/60 bg-amber-950/20 px-3 py-2 text-sm leading-6 text-amber-200">{document.fictionalNotice}</p>}
      {primary && <SavedReportSection key={`${version.id}:${primary.id}`} section={primary} primary citations={citations} language={language} rating={version.decision} onNavigateEvidence={onNavigateEvidence} />}
      {document.sections.filter((section) => section !== primary).map((section) => <SavedReportSection key={`${version.id}:${section.id}`} section={section} citations={citations} language={language} onNavigateEvidence={onNavigateEvidence} />)}
      <details className="rounded-lg border border-zinc-800 p-4" onToggle={(event) => setMetadataOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-medium text-zinc-200 focus-visible:outline focus-visible:outline-offset-4">
          {language === "zh" ? "版本与运行配置" : "Version and run metadata"}
        </summary>
        <p className="mt-4 text-sm leading-6 text-zinc-400">{document.disclaimer}</p>
        <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
          {metadata.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-zinc-500">{label}</dt>
              <dd className="mt-1 break-words text-zinc-200">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function SavedReportSection({ section, primary = false, citations, language, rating = "", onNavigateEvidence }: {
  section: ReturnType<typeof buildReportPreview>["sections"][number]; primary?: boolean;
  citations?: SavedReportCitations; language: SystemLanguage; rating?: string;
  onNavigateEvidence?: SavedEvidenceNavigation;
}) {
  const [open, setOpen] = useState(primary);
  const markdown = useMemo(() => {
    const plugins = section.id === "risk-and-portfolio" ? decisionReportPlugins(rating) : [];
    const Markdown = section.id === "risk-and-portfolio" ? DecisionReportReading : ReportMarkdown;
    return <Markdown content={section.content} language={language} identity={section.content} remarkPlugins={citations ? [...plugins, [remarkSavedReportCitations, citations]] : plugins} components={citations ? {
            a: ({ node, href, children, ...props }) => {
              const recordId = node?.properties["dataEvidenceId"] ?? node?.properties["data-evidence-id"];
              const target = typeof recordId === "string" ? citations.targets.get(recordId) : undefined;
              if (typeof recordId !== "string" || !target || href !== savedEvidenceHref(target)) {
                return <a {...props} href={href}>{children}</a>;
              }
              return <a {...props} href={href} aria-label={language === "zh" ? `查看所选版本的依据 ${citations.numbers.get(recordId)}` : `View evidence in this saved version: ${citations.numbers.get(recordId)}`} onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); event.currentTarget.click(); }
              }} onClick={(event) => {
                event.preventDefault();
                if (!event.currentTarget.isConnected) return;
                if (onNavigateEvidence) onNavigateEvidence(citations, recordId);
                else navigateSavedEvidence(citations, recordId, event.currentTarget.ownerDocument);
              }}>{children}</a>;
            },
          } : undefined} />;
  }, [section.id, section.content, citations, language, rating, onNavigateEvidence]);
  const report = (primary || open) && markdown;
  const className = primary ? "py-2" : "rounded-lg border border-zinc-800 p-4";
  return primary ? <section className={className} aria-label={section.title}>{report}</section>
    : <details className={className} aria-label={section.title} onToggle={(event) => setOpen(event.currentTarget.open)}><summary className="cursor-pointer text-sm font-medium text-zinc-200">{section.title}</summary><div className="mt-4">{report}</div></details>;
}
