"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Clock3, Hourglass } from "lucide-react";
import { agentTeams, type AnalysisTask, type SystemLanguage } from "@/lib/types";
import { agentLabel, agentRole, formatDuration } from "@/components/task-center/utils";
import styles from "./progress.module.css";

const stages: Record<string, Record<SystemLanguage, string>> = {
  startup: { zh: "准备", en: "Setup" },
  "Analyst Team": { zh: "数据分析", en: "Analysis" },
  "Research Team": { zh: "多空研判", en: "Debate" },
  "Trading Team": { zh: "交易方案", en: "Trading" },
  "Risk Management": { zh: "风险评估", en: "Risk" },
  Portfolio: { zh: "组合决策", en: "Decision" },
};

type ProgressProps = {
  task: Pick<AnalysisTask, "agentStatuses" | "updatedAt">;
  starting: boolean;
  language: SystemLanguage;
  onDetails: () => void;
};

function describeActivity(statuses: AnalysisTask["agentStatuses"], starting: boolean, language: SystemLanguage) {
  const zh = language === "zh";
  const active = agentTeams.flatMap(team => team.agents).filter(agent => statuses[agent] === "in_progress");
  const states = Object.values(statuses);
  const delivered = states.filter(state => state === "completed").length;
  if (starting) return zh ? ["正在启动分析", "等待研究引擎接收任务"] : ["Starting analysis", "Waiting for the research engine"];
  if (!states.length) return zh ? ["正在准备研究环境", "任务已接收，等待研究团队就绪"] : ["Setting up research", "Task received, waiting for the team"];
  if (active.length === 1) {
    const name = agentLabel(active[0], language);
    return [zh ? `${name}正在工作` : `${name} is working`, agentRole(active[0], language)];
  }
  if (active.length > 1) return [
    zh ? `${active.length} 位成员正在并行分析` : `${active.length} roles working in parallel`,
    active.map(agent => agentLabel(agent, language)).join(zh ? "、" : ", "),
  ];
  if (states.includes("error")) return zh ? ["部分角色运行异常", "可在运行详情中查看记录"] : ["A role reported an error", "Check run details for updates"];
  if (statuses["Portfolio Manager"] === "completed" || delivered === states.length) {
    return zh ? ["正在汇总研究结果", "等待最终结论确认"] : ["Finalizing research", "Waiting for the confirmed conclusion"];
  }
  if (delivered) return zh
    ? ["等待下一步分析", `已有 ${delivered} 位成员交付研究结果`]
    : ["Waiting for the next step", `Results received from ${delivered} of ${states.length} roles`];
  return zh ? ["分析已启动", "团队已就绪，等待首条分析进展"] : ["Analysis started", "Team ready, waiting for the first analyst"];
}

export function LiveAnalysisProgress({ task, starting, language, onDetails }: ProgressProps) {
  // A rerun can still have the previous run's snapshot until admission is confirmed.
  const statuses = starting ? {} : task.agentStatuses;
  const [title, detail] = describeActivity(statuses, starting, language);
  const begun = Object.values(statuses).some(state => state !== "pending");
  const steps = [{ team: "startup", active: !begun, done: begun }, ...agentTeams.map(({ team, agents }) => {
    const assigned = agents.filter(agent => statuses[agent] !== undefined);
    return {
      team,
      active: assigned.some(agent => statuses[agent] === "in_progress"),
      done: assigned.length > 0 && assigned.every(agent => statuses[agent] === "completed"),
    };
  })];
  const zh = language === "zh";
  return <div className={styles.progress}>
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span aria-hidden="true" className={styles.signal}><i /><i /><i /><i /><i /></span>
      <div className="min-w-0" aria-live="polite" aria-atomic="true">
        <h3 className="text-base font-semibold tracking-tight text-slate-100">{title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-slate-400">{detail}</p>
      </div>
    </div>
    <ol aria-label={zh ? "研究阶段" : "Research stages"} className={styles.stages}>
      {steps.map(({ team, active, done }) => <li key={team} aria-current={active ? "step" : undefined} data-done={done}>
        <span className="flex items-center justify-center gap-1">
          {done && <><Check className="size-3" aria-hidden="true" /><span className="sr-only">{zh ? "已完成" : "Completed "}</span></>}
          {stages[team][language]}
        </span>
      </li>)}
    </ol>
    <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs sm:min-w-32">
      <UpdateAge updatedAt={starting ? undefined : task.updatedAt} language={language} />
      <button type="button" onClick={onDetails} className="inline-flex items-center gap-1 rounded py-0.5 text-sky-300 hover:text-sky-100">
        {zh ? "查看运行详情" : "Run details"}<ArrowUpRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  </div>;
}

// Only the clock needs a per-second render. It never advances a research stage.
function UpdateAge({ updatedAt, language }: { updatedAt?: string; language: SystemLanguage }) {
  const [mountedAt] = useState(Date.now);
  const [now, setNow] = useState(mountedAt);
  useEffect(() => {
    let timer: number | undefined;
    const tick = () => setNow(Date.now());
    function syncVisibility() {
      window.clearInterval(timer);
      if (document.hidden) return;
      tick();
      timer = window.setInterval(tick, 1000);
    }
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.clearInterval(timer);
    };
  }, []);
  const last = Date.parse(updatedAt ?? "");
  const confirmed = Number.isFinite(last);
  const age = Math.max(0, Math.floor((now - (confirmed ? last : mountedAt)) / 1000));
  const zh = language === "zh";
  const waiting = age >= 60;
  const Icon = waiting ? Hourglass : Clock3;
  const time = formatDuration(age);
  const label = !confirmed ? (zh ? `已等待 ${time}` : `Waiting ${time}`)
    : waiting ? (zh ? `已 ${age} 秒未更新` : `No update for ${time}`)
    : zh ? (age === 0 ? "刚刚更新" : `${age} 秒前更新`) : (age === 0 ? "Just updated" : `Updated ${age}s ago`);
  return <span data-waiting={waiting} className="inline-flex items-center gap-1.5 leading-5 tabular-nums text-slate-300 data-[waiting=true]:text-amber-200">
    <Icon className="size-3.5" aria-hidden="true" />{label}
  </span>;
}
