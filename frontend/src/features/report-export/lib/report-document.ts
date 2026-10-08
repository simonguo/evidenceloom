import type { ReportVersion, SystemLanguage } from "@/lib/types";
import { buildOutputQualityView } from "@/features/output-quality/lib/quality";
import type { ReportDocument, ReportDocumentSection } from "../types";
import { exportEvidence } from "@/features/evidence/lib/export";
import { copyExportMemory } from "@/features/memory/lib/export";
import { savedReportScopeLabel } from "@/components/task-center/decision-report/research-scope";

import { reportLabels as labels, reportReadingSections } from "./report-content";

export function buildReportMetadata(
  taskId: string,
  version: ReportVersion,
  language: SystemLanguage,
): [string, string][] {
  const text = labels[language];
  const instrument = [version.task.ticker, version.task.instrumentName].filter(Boolean).join(" · ");
  const memory = copyExportMemory(version);
  const runValues = version.run
    ? [
      version.run.appVersion,
      version.run.llmProvider,
      version.run.quickThinkLlm,
      version.run.deepThinkLlm,
      version.run.coreStockApis,
      version.run.technicalIndicators,
      version.run.fundamentalData,
      version.run.newsData,
      String(version.run.maxDebateRounds),
      String(version.run.maxRiskRounds),
      (memory.bundle?.decision_snapshot.contract.resolved_benchmark ?? version.run.benchmarkTicker) || "—",
    ]
    : Array.from({ length: 11 }, () => text.legacy);

  const metadataValues = [
    taskId,
    `v${version.versionNumber}`,
    version.id,
    instrument,
    version.task.analysisDate,
    version.createdAt,
    version.task.assetType,
    `${version.task.researchDepth} ${text.rounds}`,
    savedReportScopeLabel(version, language),
    version.task.outputLanguage,
    version.decision || "—",
    ...runValues,
  ];

  return [
      ...text.metadata.map((label, index): [string, string] => [label, metadataValues[index] ?? "—"]),
      ...(version.run?.coreVersion ? [[language === "zh" ? "研究核心版本" : "Research Core Version", version.run.coreVersion] as [string, string]] : []),
      ...(memory.bundle ? [[language === "zh" ? "冻结的评估期限" : "Frozen evaluation horizon", `${memory.bundle.decision_snapshot.contract.holding_period_days} common complete provider daily rows`] as [string, string]] : []),
      ...(version.run?.toolVendors && Object.keys(version.run.toolVendors).length
        ? [[language === "zh" ? "配置的工具适配器" : "Configured tool adapters", Object.entries(version.run.toolVendors).map(([key, value]) => `${key}: ${value}`).join(", ")] as [string, string]] : []),
    ];
}

export function buildReportDocument(taskId: string, origin: "analysis" | "demo", version: ReportVersion, language: SystemLanguage): ReportDocument {
  const text = labels[language];
  return {
    taskId,
    title: `${text.title}: ${version.task.ticker}`,
    disclaimer: text.disclaimer,
    fictionalNotice: origin === "demo" ? text.fictional : "",
    metadata: buildReportMetadata(taskId, version, language),
    sections: buildSections(version, language),
    outputQuality: buildOutputQualityView(version.outputQuality, language),
    language,
    version,
    evidence: exportEvidence(version.evidenceBundle, version.evidenceValidation),
  };
}

function buildSections(version: ReportVersion, language: SystemLanguage): ReportDocumentSection[] {
  return reportReadingSections(version, language, false).map(({ id, title, readContent }) => ({ id, title, content: readContent() }));
}
