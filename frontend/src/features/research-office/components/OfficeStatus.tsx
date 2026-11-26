import { Activity, CircleAlert, CircleCheck, CircleMinus, Clock3, Hourglass, PauseCircle } from "lucide-react";
import { agentWorkStateLabel } from "@/components/task-center/utils";
import type { SystemLanguage } from "@/lib/types";
import { officeColors, type OfficeState } from "../lib/office-model";

const icons = {
  in_progress: Activity,
  completed: CircleCheck,
  pending: Clock3,
  sync_pending: Hourglass,
  error: CircleAlert,
  stopped: PauseCircle,
  not_selected: CircleMinus,
};

export function officeStatusLabel(state: OfficeState, language: SystemLanguage) {
  if (state === "not_selected") return language === "zh" ? "未参与" : "Not assigned";
  if (state === "pending") return language === "zh" ? "等待中" : "Waiting";
  return agentWorkStateLabel(state, language);
}

export function OfficeStatus({ state, language, className }: {
  state: OfficeState; language: SystemLanguage; className?: string;
}) {
  const Icon = icons[state];
  return <span className={`inline-flex items-center gap-1.5 ${className ?? ""}`} style={{ color: officeColors[state] }}>
    <Icon className="size-[1em] shrink-0" aria-hidden="true" />
    {officeStatusLabel(state, language)}
  </span>;
}
