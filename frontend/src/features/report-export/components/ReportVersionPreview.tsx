"use client";

import { useMemo } from "react";
import { useReportDisclosure } from "../hooks/ReportReadingSession";
import type { ReportVersion, SystemLanguage, TaskOrigin } from "@/lib/types";
import { ReportMarkdown } from "@/components/task-center/components/ReportMarkdown";
import { buildReportPreview } from "../lib/report-content";
import { useSavedReportCitations } from "../hooks/useSavedReportCitations";
import { navigateSavedEvidence, remarkSavedReportCitations, savedEvidenceHref } from "../lib/saved-report-citations";
import type { SavedEvidenceNavigation, SavedReportCitations } from "../lib/saved-report-citations";
import { decisionReportPlugins } from "@/components/task-center/decision-report/decision-first-markdown";
import { DecisionReportReading } from "@/components/task-center/decision-report/DecisionReportReading";

export function ReportVersionPreview({
  version, taskId, origin, language, onNavigateEvidence,
}: {
  version: ReportVersion;
  taskId: string;
  origin: TaskOrigin;
  language: SystemLanguage;
  onNavigateEvidence?: SavedEvidenceNavigation;
}) {
  const document = useMemo(() => buildReportPreview(version, origin, language), [origin, version, language]);
  const citations = useSavedReportCitations(taskId, version, Boolean(onNavigateEvidence));
  const primary = document.sections.find((section) => section.id === "risk-and-portfolio") ?? document.sections[0];
  const supporting = document.sections.filter((section) => section !== primary);
  const { expanded, onChange: setExpanded } = useReportDisclosure("full-analysis", version);
  return (
    <div className="mt-4 space-y-5" aria-label={language === "zh" ? `报告版本 v${version.versionNumber} 预览` : `Report version v${version.versionNumber} preview`}>
      {document.fictionalNotice && <p className="rounded-md border border-amber-800/60 bg-amber-950/20 px-3 py-2 text-sm leading-6 text-amber-200">{document.fictionalNotice}</p>}
      {primary && <SavedReportSection key={`${version.id}:${primary.id}`} identity={version} section={primary} primary citations={citations} language={language} rating={version.decision} onNavigateEvidence={onNavigateEvidence} />}
      {supporting.length > 0 && <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)} className="rounded-lg border border-zinc-800 p-4">
        <summary className="cursor-pointer text-sm font-medium text-sky-300 focus-visible:outline focus-visible:outline-offset-4">{language === "zh" ? "查看完整分析" : "Read full analysis"}</summary>
        {expanded && <div className="mt-4 space-y-3">{supporting.map((section) => <SavedReportSection key={`${version.id}:${section.id}`} identity={version} section={section} citations={citations} language={language} onNavigateEvidence={onNavigateEvidence} />)}</div>}
      </details>}
      <p className="text-xs leading-5 text-zinc-500">{document.disclaimer}</p>
    </div>
  );
}

function SavedReportSection({ section, identity, primary = false, citations, language, rating = "", onNavigateEvidence }: {
  identity: ReportVersion;
  section: ReturnType<typeof buildReportPreview>["sections"][number]; primary?: boolean;
  citations?: SavedReportCitations; language: SystemLanguage; rating?: string;
  onNavigateEvidence?: SavedEvidenceNavigation;
}) {
  const { expanded: open, onChange: setOpen } = useReportDisclosure(section.id, identity);
  const expansion = useReportDisclosure(`${section.id}:full-reasoning`, identity);
  const markdown = useMemo(() => {
    if (!primary && !open) return null;
    const content = section.readContent();
    const plugins = section.id === "risk-and-portfolio" ? decisionReportPlugins(rating) : [];
    const Markdown = section.id === "risk-and-portfolio" ? DecisionReportReading : ReportMarkdown;
    return <Markdown content={content} language={language} identity={content} expansion={expansion} remarkPlugins={citations ? [...plugins, [remarkSavedReportCitations, citations]] : plugins} components={citations ? {
            a: ({ node, href, children, ...props }) => {
              const recordId = node?.properties["dataEvidenceId"] ?? node?.properties["data-evidence-id"];
              const target = typeof recordId === "string" ? citations.targets.get(recordId) : undefined;
              if (typeof recordId !== "string" || !target || href !== savedEvidenceHref(target)) {
                return <a {...props} href={href}>{children}</a>;
              }
              return <a {...props} href={onNavigateEvidence ? savedEvidenceHref(`${target}:reading`) : href} aria-label={language === "zh" ? `查看所选版本的依据 ${citations.numbers.get(recordId)}` : `View evidence in this saved version: ${citations.numbers.get(recordId)}`} onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); event.currentTarget.click(); }
              }} onClick={(event) => {
                event.preventDefault();
                if (!event.currentTarget.isConnected) return;
                if (onNavigateEvidence) onNavigateEvidence(citations, recordId, event.currentTarget);
                else navigateSavedEvidence(citations, recordId, event.currentTarget.ownerDocument);
              }}>{children}</a>;
            },
          } : undefined} />;
  }, [section, primary, open, expansion, citations, language, rating, onNavigateEvidence]);
  const report = (primary || open) && markdown;
  const className = primary ? "py-2" : "rounded-lg border border-zinc-800 p-4";
  return primary ? <section className={className} aria-label={section.title}>{report}</section>
    : <details open={open} className={className} aria-label={section.title} onToggle={(event) => setOpen(event.currentTarget.open)}><summary className="cursor-pointer text-sm font-medium text-zinc-200">{section.title}</summary><div className="mt-4">{report}</div></details>;
}
