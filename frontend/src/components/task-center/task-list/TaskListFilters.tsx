import { ChevronDown, Search, X } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import type { SystemLanguage } from "@/lib/types";
import { localizedDecision } from "../utils";
import type { DecisionFilter, StatusFilter } from "./useTaskFilters";

type TaskListFiltersProps = {
  query: string;
  decisionFilter: DecisionFilter;
  language: SystemLanguage;
  onQueryChange: (query: string) => void;
  onDecisionChange: (decision: DecisionFilter) => void;
  status?: StatusFilter;
  onStatusChange?: (value: StatusFilter) => void;
};

const decisions = ["buy", "overweight", "hold", "underweight", "sell", "review"] as const;
const states = ["idle", "queued", "starting", "running", "stopping", "completed", "error", "stopped", "result_pending", "cleanup_failed"] as const;
const selectStyle = "h-9 w-full appearance-none rounded-lg border border-white/10 bg-[#14171b] pl-3 pr-8 text-[13px] text-zinc-300 hover:border-white/20";
const arrowStyle = "pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-zinc-400";

export function TaskListFilters({ query, decisionFilter, language, onQueryChange, onDecisionChange, status, onStatusChange }: TaskListFiltersProps) {
  const t = createTranslator(language);
  return <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
    <label className="relative w-full sm:w-60">
      <span className="sr-only">{t("taskSearch")}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
      <input type="search" value={query} onChange={event => onQueryChange(event.target.value)} placeholder={t("taskSearchPlaceholder")}
        className="h-9 w-full rounded-lg border border-white/10 bg-[#14171b] pl-9 pr-8 text-[13px] text-zinc-200 placeholder:text-zinc-400" />
      {query && <button type="button" onClick={() => onQueryChange("")} title={t("clearSearch")} aria-label={t("clearSearch")}
        className="absolute right-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white">
        <X className="size-3.5" />
      </button>}
    </label>
    <label className="relative flex-1 sm:flex-none">
      <span className="sr-only">{t("decision")}</span>
      <select value={decisionFilter} onChange={event => onDecisionChange(event.target.value as DecisionFilter)} className={selectStyle}>
        <option value="all">{t("allDecisions")}</option>
        {decisions.map(decision => <option key={decision} value={decision}>{localizedDecision(decision, language)}</option>)}
        <option value="none">{t("noDecision")}</option>
      </select>
      <ChevronDown className={arrowStyle} />
    </label>
    {onStatusChange && <label className="relative flex-1 sm:flex-none">
      <span className="sr-only">{t("status")}</span>
      <select value={status} onChange={event => onStatusChange(event.target.value as StatusFilter)} className={selectStyle}>
        <option value="all">{language === "zh" ? "全部状态" : "All statuses"}</option>
        {states.map(state => <option key={state} value={state}>{t(state)}</option>)}
      </select>
      <ChevronDown className={arrowStyle} />
    </label>}
  </div>;
}
