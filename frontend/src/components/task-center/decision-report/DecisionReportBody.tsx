"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { DecisionSource } from "@/features/evidence/components/DecisionSource";
import { EvidenceVerificationScope } from "@/features/evidence/hooks/EvidenceVerificationScope";
import { remarkReportCitations, reportEvidenceHref } from "@/features/evidence/lib/report-citations";
import { DecisionReportReading } from "./DecisionReportReading";
import { decisionReportPlugins } from "./decision-first-markdown";

type Selection = {
  open: boolean; recordId: string; taskId: string; ticker: string; date: string;
  reports: AnalysisTask["reportSections"]; bundle: AnalysisTask["evidenceBundle"];
  invalid: AnalysisTask["evidenceValidation"]; trigger: HTMLAnchorElement;
};

export function DecisionReportBody({ task, language, reportKey = "final_trade_decision" }: {
  task: AnalysisTask; language: SystemLanguage; reportKey?: string;
}) {
  const content = task.reportSections[reportKey] ?? "";
  const panelId = useId();
  const panel = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<Selection>();
  const zh = language === "zh";
  // Numbers are reading aids, not a claim that a reference is supported or verified.
  const citations = useMemo(() => {
    const ids = [...new Set([...content.matchAll(/\[E:(ev-[a-f0-9]{32})\]/g)].map(match => match[1]))];
    return { targets: new Map(ids.map(id => [id, panelId])), numbers: new Map(ids.map((id, index) => [id, index + 1])) };
  }, [content, panelId]);
  const current = selection && selection.taskId === task.id && selection.ticker === task.ticker && selection.date === task.analysisDate
    && selection.reports === task.reportSections && selection.bundle === task.evidenceBundle && selection.invalid === task.evidenceValidation ? selection : undefined;
  const active = current?.open ? current : undefined;
  useEffect(() => {
    if (active) { panel.current?.focus(); panel.current?.scrollIntoView?.({ block: "nearest" }); }
  }, [active]);
  const close = () => {
    setSelection(previous => previous ? { ...previous, open: false } : undefined);
    if (active?.trigger.isConnected) active.trigger.focus();
  };
  const markdown = useMemo(() => <DecisionReportReading content={content} language={language} identity={task.reportSections}
    onViewChange={() => setSelection(previous => previous ? { ...previous, open: false } : undefined)}
    remarkPlugins={[...(reportKey === "final_trade_decision" ? decisionReportPlugins(task.decision) : []), [remarkReportCitations, citations]]} components={{
    a: ({ node, href, children, ...props }) => {
      const recordId = node?.properties["dataEvidenceId"] ?? node?.properties["data-evidence-id"];
      if (typeof recordId !== "string" || !citations.targets.has(recordId) || href !== reportEvidenceHref(panelId)) return <a {...props} href={href}>{children}</a>;
      return <a {...props} href={href} aria-label={zh ? `查看依据 ${citations.numbers.get(recordId)}` : `View source ${citations.numbers.get(recordId)}`} onClick={(event) => {
        event.preventDefault();
        if (event.currentTarget.isConnected) setSelection({ open: true, recordId, taskId: task.id, ticker: task.ticker, date: task.analysisDate,
          reports: task.reportSections, bundle: task.evidenceBundle, invalid: task.evidenceValidation, trigger: event.currentTarget });
      }}>{children}</a>;
    },
  }} />, [content, citations, panelId, zh, language, reportKey, task.id, task.ticker, task.analysisDate, task.decision, task.reportSections, task.evidenceBundle, task.evidenceValidation]);
  return <>
    {markdown}
    {current && <EvidenceVerificationScope bundle={task.evidenceBundle} invalid={task.evidenceValidation} reports={task.reportSections}>
    {active && <aside ref={panel} id={panelId} tabIndex={-1} aria-label={zh ? "引用来源" : "Referenced source"}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className="mt-5 scroll-mt-24 rounded-lg border border-sky-900/70 bg-sky-950/10 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium text-sky-200">{zh ? "依据" : "Source"} {citations.numbers.get(active.recordId)}</h4>
        <button type="button" onClick={close} className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white">{zh ? "关闭来源" : "Close source"}</button>
      </div>
      <DecisionSource key={active.recordId} task={task} recordId={active.recordId} language={language} />
    </aside>}
    </EvidenceVerificationScope>}
  </>;
}
