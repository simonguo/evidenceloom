"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { ArrowUpRight, Box, Crosshair, List, Pause, Play } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";
import { agentLabel, agentRole, agentWorkStateLabel, teamLabel, taskDetailHref } from "@/components/task-center/utils";
import { StatusPill } from "@/components/task-center/components/StatusPill";
import { AgentProcessDrawer } from "@/components/task-center/components/AgentProcessDrawer";
import { officeColors, officeFocus, officeSeats } from "../lib/office-model";

const OfficeScene = dynamic(() => import("./OfficeScene").then(module => module.OfficeScene), { ssr: false,
  loading: () => <div role="status" className="flex h-[440px] items-center justify-center text-sm text-slate-400 sm:h-[580px]">Loading 3D…</div> });

export function ResearchOffice({ task, status, language }: { task: AnalysisTask; status: TaskDisplayStatus; language: SystemLanguage }) {
  const zh = language === "zh";
  const seats = useMemo(() => officeSeats(task, status), [task, status]);
  const [pinned, setPinned] = useState("");
  const [following, setFollowing] = useState(true);
  const selected = !following && seats.some(seat => seat.agent === pinned && seat.state !== "not_selected") ? pinned : officeFocus(seats);
  const selectRole = (agent: string) => { setPinned(agent); setFollowing(false); };
  const [threeD, setThreeD] = useState(true), [paused, setPaused] = useState(false), [drawerOpen, setDrawerOpen] = useState(false);
  const openRole = (agent: string) => { selectRole(agent); setDrawerOpen(true); };
  const seat = seats.find(item => item.agent === selected && item.state !== "not_selected");
  const working = seats.filter(item => item.state === "in_progress").length;
  const delivered = seats.filter(item => item.state === "completed").length;
  const assigned = seats.filter(item => item.state !== "not_selected").length;
  const stateLabel = (state: (typeof seats)[number]["state"]) => state === "not_selected" ? (zh ? "未参与" : "Not assigned") : agentWorkStateLabel(state, language);
  return <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 p-5">
      <div><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold text-white">{task.ticker}</h2><StatusPill status={task.status} taskId={task.id} />{task.origin === "demo" && <span className="text-xs text-amber-300">{zh ? "虚构示例" : "Fictional example"}</span>}</div>
        <p className="mt-2 text-sm text-slate-400">{task.instrumentName} · {task.analysisDate}</p></div>
      <Link href={taskDetailHref(task.id)} className="inline-flex items-center gap-2 rounded-lg border border-sky-700 bg-sky-950/50 px-4 py-2 text-sm text-sky-200">{zh ? "查看决策" : "View decision"}<ArrowUpRight className="size-4" /></Link>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3">
      <p className="text-sm text-slate-300">{zh ? `${working} 位工作中 · ${delivered}/${assigned} 位已交付` : `${working} working · ${delivered}/${assigned} delivered`}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={following} onClick={() => { setPinned(selected); setFollowing(value => !value); }} className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs ${following ? "border-sky-700 bg-sky-950/50 text-sky-200" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>
          <Crosshair className="size-3.5" aria-hidden="true" />{zh ? "跟随进展" : "Follow progress"}
        </button>
        {threeD && <button type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused} className="inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-xs text-slate-300 hover:bg-slate-800">{paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}{zh ? (paused ? "开启动画" : "暂停动画") : (paused ? "Enable motion" : "Pause motion")}</button>}
        <button type="button" onClick={() => setThreeD(value => !value)} aria-pressed={threeD} className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-200">{threeD ? <List className="size-3.5" /> : <Box className="size-3.5" />}{zh ? (threeD ? "仅看列表" : "显示 3D") : (threeD ? "List only" : "Show 3D")}</button>
      </div>
    </div>
    {threeD && <OfficeScene seats={seats} selected={selected} language={language} paused={paused || drawerOpen} onSelect={openRole} />}
    <div className="flex flex-wrap gap-x-5 gap-y-2 border-y border-slate-800 px-5 py-3 text-xs text-slate-400">
      {(["in_progress", "completed", "pending", "sync_pending", "error"] as const).map(state => <span key={state} className="inline-flex items-center gap-2"><i className="size-2 rounded-full" style={{ backgroundColor: officeColors[state] }} />{stateLabel(state)}</span>)}
    </div>
    <div className="grid gap-6 p-5 xl:grid-cols-[1fr_280px]">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[...new Set(seats.map(item => item.team))].map(team => <section key={team}><h3 className="mb-2 text-xs font-medium text-slate-400">{teamLabel(team, language)}</h3><div className="space-y-1.5">
          {seats.filter(item => item.team === team).map(item => <button key={item.agent} type="button" disabled={item.state === "not_selected"} onClick={() => openRole(item.agent)} aria-pressed={selected === item.agent} aria-haspopup="dialog" title={zh ? "查看研究与进展" : "View research and progress"}
            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs disabled:opacity-40 ${selected === item.agent ? "border-sky-600 bg-sky-950/40" : "border-slate-800 hover:border-slate-600"}`}>
            <span className="text-slate-200"><span className="mr-2 text-slate-500">{String(item.number).padStart(2, "0")}</span>{agentLabel(item.agent, language)}</span><span style={{ color: officeColors[item.state] }}>{stateLabel(item.state)}</span>
          </button>)}
        </div></section>)}
      </div>
      <aside className="rounded-xl border border-slate-800 bg-slate-900/40 p-4" aria-label={zh ? "选中角色" : "Selected role"}>
        {seat ? <><p className="text-xs text-sky-300">{stateLabel(seat.state)}</p><h3 className="mt-2 font-semibold text-white">{agentLabel(seat.agent, language)}</h3><p className="mt-3 text-sm leading-6 text-slate-400">{agentRole(seat.agent, language)}</p><button type="button" aria-haspopup="dialog" onClick={() => openRole(seat.agent)} className="mt-5 inline-flex items-center gap-2 text-sm text-sky-300 hover:text-sky-100">{zh ? "查看研究与进展" : "View research and progress"}<ArrowUpRight className="size-4" /></button></> : <p className="text-sm leading-6 text-slate-400">{zh ? "角色进度将在分析开始后显示。" : "Role progress will appear when analysis starts."}</p>}
      </aside>
    </div>
    {drawerOpen && seat && <AgentProcessDrawer task={task} taskStatus={status} agent={seat.agent} language={language} activeReports={Object.entries(task.reportSections).filter(([, value]) => Boolean(value))} onSelectAgent={selectRole} onClose={() => setDrawerOpen(false)} />}
  </section>;
}
