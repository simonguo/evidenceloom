"use client";

import { useEffect, useRef, useState } from "react";
import { agentLabel, agentWorkStateLabel } from "@/components/task-center/utils";
import type { SystemLanguage } from "@/lib/types";
import { createOfficeScene } from "../lib/office-scene";
import { createFrameLoop } from "../lib/frame-loop";
import { officeColors, type OfficeSeat } from "../lib/office-model";

export function OfficeScene({ seats, selected, language, paused, onSelect }: {
  seats: OfficeSeat[]; selected: string; language: SystemLanguage; paused: boolean; onSelect: (agent: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null), canvasHost = useRef<HTMLDivElement>(null);
  const latest = useRef({ seats, selected, paused }); latest.current = { seats, selected, paused };
  // Journal snapshots detach arrays even when only logs change. The renderer's
  // update reads role identity/state; labels and callbacks still render normally.
  const workState = JSON.stringify(seats.map(({ agent, state }) => [agent, state]));
  const refresh = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  const [labels, setLabels] = useState<Array<{ agent: string; left: number; top: number }>>([]);
  useEffect(() => {
    const element = host.current!, target = document.createElement("canvas");
    // Each effect owns its context. Strict Mode cleanup must not lose the next setup's context.
    target.className = "h-full w-full";
    canvasHost.current!.appendChild(target);
    let office: ReturnType<typeof createOfficeScene>;
    try { office = createOfficeScene(target, latest.current.seats); }
    catch { target.remove(); setFailed(true); return; }
    let inView = true, disposed = false, animated = false;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const loop = createFrameLoop(time => office.render(time, animated));
    const configure = () => {
      if (disposed) return;
      const value = latest.current;
      office.update(value.seats, value.selected);
      animated = !value.paused && !motion.matches && value.seats.some(seat => seat.state === "in_progress");
      loop.configure({ visible: inView && !document.hidden, moving: animated });
    };
    refresh.current = configure;
    const resize = () => {
      if (disposed || element.clientWidth === 0) return;
      setLabels(office.resize(element.clientWidth, element.clientHeight));
      office.update(latest.current.seats, latest.current.selected);
      // Paint a still frame even in an occluded window; only animation needs visibility.
      office.render(0, false); loop.invalidate();
    };
    const size = new ResizeObserver(resize); size.observe(element);
    const visibility = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? false; configure(); }); visibility.observe(element);
    const release = () => { if (disposed) return; disposed = true; loop.dispose(); size.disconnect(); visibility.disconnect(); target.remove(); office.dispose(); };
    const lost = (event: Event) => { event.preventDefault(); release(); setFailed(true); };
    target.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", configure); motion.addEventListener("change", configure);
    resize(); configure();
    return () => {
      refresh.current = null; target.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", configure); motion.removeEventListener("change", configure); release();
    };
  }, []);
  useEffect(() => { refresh.current?.(); }, [workState, selected, paused]);
  const zh = language === "zh";
  return <div ref={host} className="relative h-[440px] overflow-hidden bg-[radial-gradient(ellipse_at_center,#142b3c_0%,#080e17_75%)] sm:h-[580px]">
    <div ref={canvasHost} aria-hidden="true" className="absolute inset-0" />
    {failed ? <div role="status" className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">{zh ? "3D 视图暂不可用。下方角色列表可继续查看研究进度。" : "3D view unavailable. Use the role list below to review progress."}</div> : <>
      {labels.map(label => {
        const seat = seats.find(item => item.agent === label.agent)!;
        const state = seat.state === "not_selected" ? (zh ? "未参与" : "Not assigned") : agentWorkStateLabel(seat.state, language);
        return <button key={label.agent} type="button" disabled={seat.state === "not_selected"} onClick={() => onSelect(label.agent)}
          aria-label={`${seat.number}. ${agentLabel(label.agent, language)} · ${state}`} aria-pressed={selected === label.agent} aria-haspopup="dialog" title={zh ? "查看研究与进展" : "View research and progress"}
          style={{ left: `${label.left}%`, top: `${label.top}%`, borderColor: officeColors[seat.state] }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-md border bg-slate-950/90 px-2 py-1 text-xs text-slate-100 shadow-lg transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300 disabled:opacity-40">
          <span style={{ color: officeColors[seat.state] }}>{String(seat.number).padStart(2, "0")}</span><span className="ml-1.5 hidden lg:inline">{agentLabel(label.agent, language)}</span>
        </button>;
      })}
    </>}
  </div>;
}
