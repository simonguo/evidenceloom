import { useMemo, useState } from "react";
import type { SystemLanguage } from "@/lib/types";
import { ResearchInputMarkdown } from "@/components/task-center/components/ReportMarkdown";
import type { EvidenceBundle, EvidenceRecord } from "../types";

export function EvidenceRecordDetails({ record, bundle, language, recordScope, sourceNumber }: {
  record: EvidenceRecord; bundle: EvidenceBundle; language: SystemLanguage; recordScope?: string; sourceNumber?: number;
}) {
  const [open, setOpen] = useState(false);
  const zh = language === "zh", unknown = zh ? "未知 / 未观测" : "Unknown / not observed";
  return <details id={recordScope ? `${recordScope}:${record.id}` : record.id} data-evidence-record-id={recordScope ? record.id : undefined} tabIndex={recordScope ? -1 : undefined}
    onToggle={event => setOpen(event.currentTarget.open)} className={`rounded-md border border-zinc-800 p-3${recordScope ? " scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" : ""}`}>
    <summary className="cursor-pointer text-xs font-medium text-zinc-300">{sourceNumber ? `[${sourceNumber}] ` : ""}{record.tool} · {record.status}{!sourceNumber && ` · ${record.id}`}</summary>
    {open && <div className="mt-3 space-y-3 text-xs text-zinc-400">
      <dl>{sourceNumber && <Fact label={zh ? "证据 ID" : "Evidence ID"} value={record.id} />}<Fact label={zh ? "有效请求参数" : "Effective request parameters"} value={JSON.stringify(record.parameters)} />
      <Fact label={zh ? "获取时间" : "Fetched at"} value={record.fetched_at} /></dl>
      {record.sources.map((source, index) => <div key={index} className="rounded bg-zinc-900/50 p-3 leading-6">
        <p>{zh ? "实际来源" : "Observed source"}: {source.provider}{source.url && <> · <a href={source.url} target="_blank" rel="noreferrer noopener" className="break-all underline">{source.url}</a></>}</p>
        <p>{zh ? "观测覆盖窗口" : "Observed coverage window"}: {source.observed_window ? `${source.observed_window.start} → ${source.observed_window.end}` : unknown}</p>
        <p>{zh ? "历史可用性" : "Historical availability"}: {source.historical_availability}</p>
        <p>{zh ? "发表日期" : "Publication dates"}: {source.publication_dates?.length ? source.publication_dates.join(", ") : unknown}</p>
        <p>{zh ? "单位 / 调整" : "Units / adjustments"}: {source.units ?? unknown} / {source.adjustments ?? unknown}</p>
        <p>{zh ? "转换" : "Transformations"}: {source.transformations.length ? source.transformations.join("; ") : unknown}</p>
        {source.data_sha256 && <Artifact hash={source.data_sha256} bundle={bundle} label={zh ? "完整精度的标准化数据" : "Full-precision normalized data"} />}
      </div>)}
      <p>{zh ? "来源尝试" : "Provider attempts"}: {record.attempts.map(attempt => `${attempt.provider}: ${attempt.status} (${attempt.elapsed_ms} ms)`).join(" · ") || unknown}</p>
      <Artifact hash={record.output_sha256} bundle={bundle} label={zh ? "确切的模型输入" : "Exact model input"} />
    </div>}
  </details>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-zinc-500">{label}</dt><dd className="mt-1 break-all text-zinc-300">{value}</dd></div>;
}
function Artifact({ hash, bundle, label }: { hash: string; bundle: EvidenceBundle; label: string }) {
  const [open, setOpen] = useState(false);
  const artifact = bundle.artifacts[hash];
  return <details className="mt-2" onToggle={event => setOpen(event.currentTarget.open)}><summary className="cursor-pointer break-all">{label} · SHA-256 {hash}</summary>
    {open && (artifact.kind === "tool_text"
      ? <div className="mt-2 max-h-80 min-w-0 overflow-y-auto rounded bg-black p-3"><ResearchInputMarkdown content={artifact.payload} /></div>
      : <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded bg-black p-3 text-xs">{artifact.payload}</pre>)}
  </details>;
}
export function FullEvidenceBundle({ bundle, language }: { bundle: EvidenceBundle; language: SystemLanguage }) {
  const [open, setOpen] = useState(false);
  const content = useMemo(() => open ? JSON.stringify(bundle, null, 2) : "", [open, bundle]);
  return <details className="rounded-md border border-zinc-800 p-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-xs text-zinc-300">{language === "zh" ? "完整保存证据包与所有内容" : "Complete saved bundle and all payloads"}</summary>
    {open && <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all text-xs text-zinc-400">{content}</pre>}
  </details>;
}
