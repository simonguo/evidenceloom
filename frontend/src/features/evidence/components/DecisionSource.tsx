"use client";

import { useState } from "react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { ResearchInputMarkdown } from "@/components/task-center/components/ReportMarkdown";
import { useEvidenceVerification } from "../hooks/EvidenceVerificationScope";

/** Mounted only after a reader asks for a source. */
export function DecisionSource({ task, recordId, language }: {
  task: Pick<AnalysisTask, "ticker" | "analysisDate" | "evidenceBundle" | "evidenceValidation" | "reportSections"> & { runId?: string }; recordId: string; language: SystemLanguage;
}) {
  const zh = language === "zh";
  const [expanded, setExpanded] = useState(false);
  const { check, bundle } = useEvidenceVerification(task.evidenceBundle, task.evidenceValidation, task.reportSections);
  if (check.status === "checking") return <p role="status" className="text-sm text-zinc-400">{zh ? "正在读取来源…" : "Reading source…"}</p>;
  const record = bundle?.instrument === task.ticker && bundle.analysis_date === task.analysisDate
    && (!task.runId || bundle.run_id === task.runId)
    ? bundle.records.find(item => item.id === recordId) : undefined;
  if (!record) return <p role="status" className="text-sm text-amber-200">{zh
    ? "这条引用的来源暂时无法核对，请勿仅凭它作出判断。"
    : "This reference cannot be checked. Do not rely on it alone for a decision."}</p>;
  // Verification requires this internal citation header; omit it from the reader's view.
  const payload = bundle!.artifacts[record.output_sha256].payload.slice(`[E:${record.id}]\n`.length);
  const excerpt = payload.slice(0, 1200);
  const hasTable = /^\s*\|?\s*:?-{3,}:?\s*\|[| :\t-]+$/m.test(payload);
  const truncated = !hasTable && !expanded && payload.length > excerpt.length;
  const status = { available: "", partial: zh ? "资料不完整" : "Partial data", empty: zh ? "未获取到资料" : "No data returned",
    unavailable: zh ? "来源不可用" : "Source unavailable", withheld: zh ? "资料未纳入本次研究" : "Data withheld from this research" }[record.status];
  return <div className="space-y-3 text-sm text-zinc-300">
    {status && <p className="text-amber-200">{status}</p>}
    {record.sources.length ? record.sources.map((source, index) => <div key={index} className="space-y-1">
      <p className="font-medium text-zinc-100">{source.provider}{source.url && <> · <a href={source.url} target="_blank" rel="noreferrer noopener" className="text-sky-300 underline underline-offset-4">{zh ? "打开原文" : "Open source"}</a></>}</p>
      <p className="text-xs text-zinc-400">{source.publication_dates?.length
        ? `${zh ? "发布于" : "Published"} ${source.publication_dates.join(", ")}`
        : (zh ? "来源未记录发布日期" : "Publication date not recorded")}
        {source.observed_window && ` · ${zh ? "数据期间" : "Data period"} ${source.observed_window.start} — ${source.observed_window.end}`}</p>
      {source.historical_availability !== "within_as_of" && <p className="text-xs text-amber-200">{source.historical_availability === "withheld"
        ? (zh ? "此资料不符合本次研究的时间范围。" : "This data is outside the research cutoff.")
        : (zh ? "尚不能确认此资料在分析日期当时已可获取。" : "Availability as of the analysis date is unconfirmed.")}</p>}
    </div>) : <p className="text-xs text-zinc-400">{zh ? "未保存原始发布方信息。" : "Original publisher information was not saved."}</p>}
    <div className="rounded-md bg-black/40 p-3">
      <p className="mb-2 text-xs text-zinc-500">{zh ? "研究时获取的内容" : "Content retrieved during research"}</p>
      <div className={expanded ? "max-h-[65vh] min-w-0 overflow-y-auto" : "max-h-80 min-w-0 overflow-y-auto"}>
        <ResearchInputMarkdown content={truncated ? `${excerpt}…` : payload} />
      </div>
      {payload.length > excerpt.length && <button type="button" onClick={() => setExpanded(!expanded)} className="mt-2 text-xs text-sky-300 hover:underline">{expanded ? (zh ? "收起" : "Show less") : (zh ? "查看完整内容" : "Show full content")}</button>}
    </div>
  </div>;
}
