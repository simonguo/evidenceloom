import { ChevronDown, Download, Loader2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { localizedDecision } from "@/components/task-center/utils";
import { savedReportScopeLabel } from "@/components/task-center/decision-report/research-scope";
import type { ExportFormat } from "../types";

export function SavedReportHeader({ version, versions, language, exporting, onSelect, onExport, actions }: {
  version: ReportVersion;
  versions: ReportVersion[];
  language: SystemLanguage;
  exporting: ExportFormat | null;
  onSelect: (id: string) => void;
  onExport: (format: ExportFormat) => void;
  actions?: ReactNode;
}) {
  const zh = language === "zh";
  const exportMenu = useRef<HTMLDetailsElement>(null);
  const hasConclusion = Boolean(version.reportSections.final_trade_decision?.trim());
  const conclusion = hasConclusion
    ? localizedDecision(version.decision, language) || (zh ? "查看决策依据" : "Review the conclusion")
    : (zh ? "未保存最终结论" : "No final conclusion saved");

  return <header aria-label={zh ? `所选已存报告 v${version.versionNumber}` : `Selected saved report v${version.versionNumber}`} className="border-b border-zinc-800 pb-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-zinc-400">{version.task.ticker}{version.task.instrumentName ? ` · ${version.task.instrumentName}` : ""}</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="report-version-select">{zh ? "报告日期" : "Report date"}</label>
        <select id="report-version-select" value={version.id} onChange={(event) => {
          if (exportMenu.current) exportMenu.current.open = false;
          onSelect(event.target.value);
        }} className="h-9 max-w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-200 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500">
          {versions.map((saved) => <option key={saved.id} value={saved.id}>{saved.task?.analysisDate || (zh ? "日期未记录" : "Date not recorded")} · v{saved.versionNumber}{saved.legacy ? (zh ? " · 历史" : " · Legacy") : ""}</option>)}
        </select>
        <details ref={exportMenu} className="relative" onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
          <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-2 rounded-md border border-zinc-700 px-3 text-sm text-zinc-200 hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 [&::-webkit-details-marker]:hidden">
            {exporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
            {exporting ? (zh ? "正在导出" : "Exporting") : (zh ? "导出" : "Export")}<ChevronDown className="size-3" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 z-20 mt-2 min-w-40 rounded-lg border border-zinc-700 bg-zinc-950 p-1 shadow-xl">
            {([['html', 'HTML'], ['md', 'Markdown'], ['json', zh ? '报告 JSON' : 'Report JSON']] as const).map(([format, label]) => <button key={format} type="button" disabled={Boolean(exporting)} onClick={(event) => {
              const disclosure = event.currentTarget.closest("details");
              if (disclosure) { disclosure.open = false; disclosure.querySelector("summary")?.focus(); }
              onExport(format);
            }} className="block w-full rounded px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:opacity-50">{label}</button>)}
          </div>
        </details>
        {actions}
      </div>
    </div>
    <p className="mt-6 text-xs font-medium tracking-wide text-sky-300">{zh ? "当时的研究判断" : "Research judgment at the time"}</p>
    <h3 className="mt-2 text-3xl font-semibold tracking-tight text-white">{conclusion}</h3>
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
      <span>{zh ? "研究范围：" : "Research scope: "}{savedReportScopeLabel(version, language)}</span>
      <span>{zh ? "研究日期" : "Research date"} <time dateTime={version.task.analysisDate}>{version.task.analysisDate}</time></span>
      <span>{zh ? "生成于" : "Generated"} <time dateTime={version.createdAt}>{formatTimestamp(version.createdAt, language)}</time></span>
    </p>
  </header>;
}

function formatTimestamp(value: string, language: SystemLanguage) {
  if (Number.isNaN(Date.parse(value))) return value;
  return new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
