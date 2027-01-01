import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { createTranslator } from "@/lib/i18n";
import { assetTypeLabel, formatDateTime } from "../utils";
import { StatusPill } from "./StatusPill";

export function TaskReportHeading({ task, language, queuePosition, children }: {
  task: AnalysisTask;
  language: SystemLanguage;
  queuePosition: number | null;
  children: ReactNode;
}) {
  const t = createTranslator(language);
  return <header className="space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="break-all text-2xl font-semibold tracking-tight text-white">{task.ticker}</h2>
          {task.instrumentName && <span className="break-words text-base text-zinc-300">{task.instrumentName}</span>}
          <StatusPill status={task.status} taskId={task.id} />
          {queuePosition !== null && Number.isSafeInteger(queuePosition) && queuePosition > 0 && <span className="text-xs text-amber-200">{t("queuePosition", { position: queuePosition })}</span>}
        </div>
        <p className="mt-2 text-xs text-zinc-400" title={`${t("createdAt")} ${formatDateTime(task.createdAt, language)}`}>
          <time dateTime={task.analysisDate}>{task.analysisDate}</time> · {assetTypeLabel(task.assetType, language)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
    {task.origin === "demo" && <p className="flex items-start gap-2 text-xs leading-5 text-amber-200/90">
      <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span><strong className="font-medium">{t("fictionalDemoBadge")}</strong> · {t("fictionalDemoNotice")}</span>
    </p>}
  </header>;
}
