import { useMemo } from "react";
import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { createTranslator } from "@/lib/i18n";
import { compactNumber, formatDuration } from "@/components/task-center/utils";
import { buildReportMetadata } from "../lib/report-document";

export function SavedReportMetadata({ taskId, version, language }: {
  taskId: string; version: ReportVersion; language: SystemLanguage;
}) {
  const metadata = useMemo(() => {
    const t = createTranslator(language);
    return [
      [t("llm"), String(version.stats.llmCalls)],
      [t("tools"), String(version.stats.toolCalls)],
      [t("tokens"), `${compactNumber(version.stats.tokensIn)}↑ ${compactNumber(version.stats.tokensOut)}↓`],
      [t("elapsed"), formatDuration(version.stats.elapsedSeconds)],
      ...buildReportMetadata(taskId, version, language),
    ];
  }, [taskId, version, language]);
  return <section aria-label={language === "zh" ? "版本与运行配置" : "Version and run metadata"}>
    <h4 className="text-sm font-medium text-zinc-200">{language === "zh" ? "版本与运行配置" : "Version and run metadata"}</h4>
    <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
      {metadata.map(([label, value]) => <div key={label} className="min-w-0">
        <dt className="text-zinc-500">{label}</dt><dd className="mt-1 break-words text-zinc-200">{value}</dd>
      </div>)}
    </dl>
  </section>;
}
