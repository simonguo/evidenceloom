import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, CalendarDays, CircleAlert, CircleCheck, Clock3, Layers, Plus } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import type { SystemLanguage } from "@/lib/types";
import type { workspaceSummary } from "./research-workspace";
import type { StatusFilter } from "./useTaskFilters";

type Props = {
  language: SystemLanguage;
  summary: ReturnType<typeof workspaceSummary>;
  secondaryAction?: ReactNode;
  filter?: StatusFilter;
  onFilter?: (filter: StatusFilter) => void;
};

function LocalDate({ language }: { language: SystemLanguage }) {
  const [date, setDate] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", { dateStyle: "full" });
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      const now = new Date();
      setDate(format.format(now).replace("星期", "  星期"));
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      clearTimeout(timer);
      timer = setTimeout(update, +next - +now);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", update); };
  }, [language]);
  return <div className="flex h-5 items-center gap-2 whitespace-pre text-[13px] font-medium tabular-nums text-gold">
    <CalendarDays className="size-4" aria-hidden="true" />{date}
  </div>;
}

export function ResearchWorkspaceHeader({ language, summary, secondaryAction, filter = "all", onFilter }: Props) {
  const t = createTranslator(language);
  const counts = [
    ["tasks", "all", summary.total, Layers, "text-gold"],
    ["completed", "completed", summary.completed, CircleCheck, "text-emerald-400"],
    ["running", "running", summary.running, Activity, "text-sky-400"],
    ["queued", "queued", summary.queued, Clock3, "text-violet-300"],
    ["error", "error", summary.failed, CircleAlert, "text-rose-400"],
  ] as const;
  return (
    <section aria-labelledby="research-workspace-title" className="space-y-5">
      <div className="office-banner overflow-hidden rounded-2xl border border-white/10 px-5 py-7 sm:px-9 md:py-8">
        <LocalDate language={language} />
        <h1 id="research-workspace-title" className="mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl">{t("researchWorkspaceTitle")}</h1>
        <p className="mt-2 max-w-[26rem] text-balance text-sm leading-6 text-zinc-300 md:text-[15px]">{t("researchWorkspaceHint")}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/tasks/new" prefetch={false} className="vercel-button min-h-10">
            <Plus className="size-[18px]" aria-hidden="true" />{t("workspaceStartResearch")}
          </Link>
          {secondaryAction}
        </div>
      </div>
      {summary.total > 0 && <dl aria-label={t("workspaceExecutionSummary")} className="surface grid grid-cols-[repeat(5,auto)] gap-1 p-1.5 sm:grid-cols-5 sm:p-2">
        {counts.map(([label, key, value, Icon, color]) => (
          <div key={key} className={`relative flex min-w-0 flex-col-reverse items-center justify-center gap-1 rounded-xl px-1 py-3 hover:bg-white/[0.035] sm:flex-row sm:gap-2 lg:gap-3 ${filter === key ? "bg-white/5" : ""}`}>
            <dt className="text-[11px] text-zinc-400 min-[380px]:text-xs sm:text-sm">
              <button type="button" className="flex items-center gap-2 after:absolute after:inset-0 after:rounded-xl aria-pressed:text-zinc-100"
                aria-pressed={filter === key} onClick={() => onFilter?.(filter === key ? "all" : key)}>
                <Icon className={`hidden size-[17px] md:block ${color}`} />{t(label)}
              </button>
            </dt>
            <dd className="text-lg font-semibold tabular-nums sm:text-xl">{value}</dd>
          </div>
        ))}
      </dl>}
    </section>
  );
}
