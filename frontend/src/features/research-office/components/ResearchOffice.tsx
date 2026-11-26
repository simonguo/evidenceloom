"use client";

import dynamic from "next/dynamic";
import { Suspense, useMemo } from "react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { createTranslator } from "@/lib/i18n";
import { AgentProcessDrawer } from "@/components/task-center/components/AgentProcessDrawer";
import { useOfficeRoleSelection } from "../hooks/useOfficeRoleSelection";
import { officeFocus, officeSeats, type OfficeState } from "../lib/office-model";
import { OfficeStatus } from "./OfficeStatus";
import styles from "./office.module.css";

const OfficeScene = dynamic(() => import("./OfficeScene").then(module => module.OfficeScene), { ssr: false });
const alwaysVisible = ["in_progress", "completed", "pending"] as const;
const exceptions = ["sync_pending", "error", "stopped", "not_selected"] as const;
export function ResearchOffice({ task, status, language, identity }: {
  task: AnalysisTask; status: TaskDisplayStatus; language: SystemLanguage; identity?: object | string;
}) {
  const zh = language === "zh";
  const t = createTranslator(language);
  const seats = useMemo(() => officeSeats(task, status), [task, status]);
  const roles = useOfficeRoleSelection(task, identity);
  const selected = officeFocus(seats);
  const seat = seats.find(item => item.agent === roles.agent && item.state !== "not_selected");
  const counts = new Map<OfficeState, number>();
  for (const item of seats) counts.set(item.state, (counts.get(item.state) ?? 0) + 1);
  const states = [...alwaysVisible, ...exceptions.filter(state => counts.has(state))];
  return <section className="flex min-w-0 flex-1 flex-col bg-[#101820]">
    <header className={`${styles.officeHeader} flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#354653] px-4 py-3 lg:px-6`}>
      <h3 className="text-base font-semibold tracking-tight text-white">{t("agentProgressReports")}</h3>
      <dl className="flex flex-wrap gap-x-4 gap-y-2" aria-label={zh ? "成员状态统计" : "Role status counts"}>
        {states.map(state => <div key={state} className="flex items-center gap-2 text-xs">
          <dt><OfficeStatus state={state} language={language} /></dt>
          <dd className="font-semibold tabular-nums text-slate-100">{counts.get(state) ?? 0}</dd>
        </div>)}
      </dl>
    </header>

    {(status === "result_pending" || status === "cleanup_failed") && <p role="status"
      className="border-b border-amber-900/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-200 sm:px-6">
      {t("agentProgressUnconfirmed")}
    </p>}

    <Suspense fallback={<div role="status" className={`${styles.loading} grid place-items-center text-sm text-slate-400`}>
      {zh ? "正在加载办公室…" : "Loading office…"}
    </div>}>
      <OfficeScene seats={seats} selected={selected} language={language} onSelect={roles.open} />
    </Suspense>
    {seat && <AgentProcessDrawer task={task} taskStatus={status} agent={seat.agent} language={language} activeReports={Object.entries(task.reportSections).filter(([, value]) => Boolean(value))} onSelectAgent={roles.open} onClose={roles.close} />}
  </section>;
}
