"use client";

import { useId, useMemo, useState, type ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import type { SystemLanguage } from "@/lib/types";
import { ReportMarkdown } from "../components/ReportMarkdown";
import { decisionReadingPreview } from "./decision-reading-preview";
import { remarkDecisionReadingLabels } from "./decision-first-markdown";
import { remarkDecisionReadingLayout } from "./decision-reading-layout";

export function DecisionReportReading({ content, language, identity, onViewChange, expansion, remarkPlugins, ...markdown }: ComponentProps<typeof ReportMarkdown> & {
  language: SystemLanguage; identity: unknown; onViewChange?: () => void;
  expansion?: { expanded: boolean; onChange: (expanded: boolean) => void };
}) {
  const preview = useMemo(() => decisionReadingPreview(content), [content]);
  const [selection, setSelection] = useState<{ content: string; identity: unknown }>();
  const expanded = expansion?.expanded ?? (selection?.content === content && selection.identity === identity);
  const plugins = useMemo(() => [...(remarkPlugins ?? []), [remarkDecisionReadingLabels, { language }] as [typeof remarkDecisionReadingLabels, { language: string }],
    ...(!expanded ? [remarkDecisionReadingLayout] : [])], [remarkPlugins, language, expanded]);
  const bodyId = useId();
  const zh = language === "zh";
  if (!preview) return <ReportMarkdown content={content} remarkPlugins={plugins} {...markdown} />;
  return <div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
      <p className="text-xs text-zinc-500">{expanded ? (zh ? "完整论证与风险" : "Full reasoning and risks") : (zh ? "决策要点" : "Decision brief")}</p>
      <button type="button" aria-expanded={expanded} aria-controls={bodyId} onClick={() => {
        if (expansion) expansion.onChange(!expanded);
        else setSelection(expanded ? undefined : { content, identity });
        onViewChange?.();
      }} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-sky-300 hover:bg-sky-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
        {expanded ? (zh ? "收起完整论证" : "Collapse full reasoning") : (zh ? "展开完整论证与风险" : "Read full reasoning and risks")}
        <ChevronDown aria-hidden="true" className={`size-4 ${expanded ? "rotate-180" : ""}`} />
      </button>
    </div>
    <div id={bodyId}><ReportMarkdown content={expanded ? content : preview} remarkPlugins={plugins} {...markdown} /></div>
  </div>;
}
