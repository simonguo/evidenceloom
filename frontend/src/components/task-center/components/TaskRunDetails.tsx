import { Activity, BarChart3, BrainCircuit, Loader2 } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { createTranslator } from "@/lib/i18n";
import { compactNumber, formatDuration } from "../utils";
import { MetricCard } from "./MetricCard";
import { EventStream } from "./EventStream";
import { OutputQualityPanel } from "@/features/output-quality/components/OutputQualityPanel";
import { IdentityInspector } from "@/features/source-identity/components/IdentityInspector";
import { ReadinessInspector } from "@/features/research-readiness/components/ReadinessInspector";
import { EvidenceInspector } from "@/features/evidence/components/EvidenceInspector";
import { MemoryInspector } from "@/features/memory/components/MemoryInspector";

export function TaskRunDetails({ task, language }: { task: AnalysisTask; language: SystemLanguage }) {
  const t = createTranslator(language);
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-4">
      <MetricCard icon={<Activity className="size-5" />} label={t("llm")} value={task.stats.llmCalls.toString()} description={t("metricLlmDescription")} />
      <MetricCard icon={<BarChart3 className="size-5" />} label={t("tools")} value={task.stats.toolCalls.toString()} description={t("metricToolsDescription")} />
      <MetricCard icon={<BrainCircuit className="size-5" />} label={t("tokens")} value={`${compactNumber(task.stats.tokensIn)}↑ ${compactNumber(task.stats.tokensOut)}↓`} description={t("metricTokensDescription")} />
      <MetricCard icon={<Loader2 className="size-5" />} label={t("elapsed")} value={formatDuration(task.stats.elapsedSeconds)} description={t("metricElapsedDescription")} />
    </div>
    {task.error && <p className="rounded-lg border border-amber-900/60 p-4 text-sm text-amber-200">{task.error}</p>}
    <OutputQualityPanel quality={task.outputQuality} language={language} />
    <IdentityInspector snapshot={task} language={language} />
    <ReadinessInspector snapshot={task} language={language} />
    <EvidenceInspector bundle={task.evidenceBundle} invalid={task.evidenceValidation} reports={task.reportSections} checkReportCitations={task.status === "completed"} language={language} />
    <MemoryInspector snapshot={task} language={language} />
    <section className="rounded-xl border border-zinc-800 p-5"><h3 className="mb-4 text-base font-semibold text-white">{t("eventStream")}</h3><EventStream key={task.id} logs={task.logs} language={language} /></section>
  </div>;
}
