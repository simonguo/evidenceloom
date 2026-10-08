"use client";

import Link from "next/link";
import { useTaskCenter } from "@/components/task-center/context";
import { createTranslator } from "@/lib/i18n";
import { useOfficeTask } from "@/features/research-office/hooks/useOfficeTask";
import { ResearchOffice } from "@/features/research-office/components/ResearchOffice";

export default function Page() {
  const { settings, sortedTasks, getTaskDisplayStatus, getTaskIdentity, hydrated } = useTaskCenter();
  const { task, select } = useOfficeTask(sortedTasks, hydrated, getTaskDisplayStatus);
  const t = createTranslator(settings.systemLanguage);
  const zh = settings.systemLanguage === "zh";
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div><p className="mb-2 text-xs font-medium tracking-[0.2em] text-sky-400">RESEARCH OPERATIONS</p><h1 className="text-2xl font-semibold text-white">{zh ? "投研作战室" : "Research office"}</h1><p className="mt-2 text-sm text-slate-400">{zh ? "看清谁在研究、进展到哪，随时回到最终决策。" : "See who is researching, follow progress, and return to the decision."}</p></div>
      {hydrated && task && <div className="min-w-0 max-w-full"><label htmlFor="office-task" className="mb-2 block text-xs text-slate-400">{zh ? "当前研究" : "Selected research"}</label><select id="office-task" value={task.id} onChange={event => select(event.target.value)} className="max-w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100">{sortedTasks.map(item => <option key={item.id} value={item.id}>{item.ticker} · {item.analysisDate} · {t(getTaskDisplayStatus?.(item) ?? item.status)}</option>)}</select></div>}
    </header>
    {!hydrated ? <p role="status" className="p-10 text-slate-400">{zh ? "正在加载研究…" : "Loading research…"}</p> : task ? <ResearchOffice identity={getTaskIdentity?.(task)} task={task} status={getTaskDisplayStatus?.(task) ?? task.status} language={settings.systemLanguage} /> : <section className="rounded-2xl border border-slate-800 p-12 text-center"><h2 className="text-lg text-white">{zh ? "开启第一项研究" : "Start your first research"}</h2><p className="mb-6 mt-3 text-sm text-slate-400">{zh ? "创建分析任务后，在这里查看团队协作。" : "Create an analysis to follow the team here."}</p><Link href="/tasks/new" className="vercel-button">{zh ? "新建分析任务" : "New analysis"}</Link></section>}
  </div>;
}
