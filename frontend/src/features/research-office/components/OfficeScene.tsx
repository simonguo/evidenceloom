"use client";

import { useEffect, useRef, useState } from "react";
import { agentLabel, teamLabel } from "@/components/task-center/utils";
import type { SystemLanguage } from "@/lib/types";
import { createOfficeScene, type OfficeAnchor } from "../lib/office-scene";
import { createFrameLoop } from "../lib/frame-loop";
import { officeColors, officeRoomDepth, officeRooms, type OfficeSeat } from "../lib/office-model";
import { OfficeStatus, officeStatusLabel } from "./OfficeStatus";
import styles from "./office.module.css";

const floorX = 3.22, floorZ = 4.65;
const floorPosition = (x: number, z: number) => ({ left: 50 + x * floorX, top: 54 + z * floorZ });

export function OfficeScene({ seats, selected, language, onSelect }: {
  seats: OfficeSeat[]; selected: string; language: SystemLanguage; onSelect: (agent: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), canvasHost = useRef<HTMLDivElement>(null);
  const followedSeat = useRef<HTMLButtonElement>(null);
  const latest = useRef({ seats, selected }); latest.current = { seats, selected };
  // Journal snapshots detach arrays even when only logs change. The renderer's
  // update reads role identity/state; labels and callbacks still render normally.
  const workState = JSON.stringify(seats.map(({ agent, state }) => [agent, state]));
  const refresh = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retryFocus = useRef(false);
  const [labels, setLabels] = useState<OfficeAnchor[]>([]);
  useEffect(() => {
    const element = host.current!, target = document.createElement("canvas");
    // Each effect owns its context. Strict Mode cleanup must not lose the next setup's context.
    target.className = "h-full w-full";
    canvasHost.current!.appendChild(target);
    let office: ReturnType<typeof createOfficeScene> | undefined;
    let loop: ReturnType<typeof createFrameLoop> | undefined;
    let size: ResizeObserver | undefined, visibility: IntersectionObserver | undefined, motion: MediaQueryList | undefined;
    let inView = true, disposed = false, animated = false;
    const release = () => {
      if (disposed) return;
      disposed = true;
      if (refresh.current === configure) refresh.current = null;
      target.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", configure); motion?.removeEventListener("change", configure);
      loop?.dispose(); size?.disconnect(); visibility?.disconnect(); target.remove();
      try { office?.dispose(); } catch { /* Graphics cleanup must not break the research view. */ }
    };
    const fail = () => { if (!disposed) { release(); setFailed(true); } };
    const protect = (operation: () => void) => { if (!disposed) { try { operation(); } catch { fail(); } } };
    function configure() {
      protect(() => {
        const value = latest.current;
        office!.update(value.seats, value.selected);
        animated = !motion!.matches && value.seats.some(seat => seat.state === "in_progress");
        loop!.configure({ visible: inView && !document.hidden, moving: animated });
      });
    }
    function resize() {
      if (element.clientWidth === 0) return;
      protect(() => {
        setLabels(office!.resize(element.clientWidth, element.clientHeight));
        office!.update(latest.current.seats, latest.current.selected);
        office!.render(0, false); loop!.invalidate();
      });
    }
    function lost(event: Event) { event.preventDefault(); fail(); }
    try {
      office = createOfficeScene(target, latest.current.seats);
      motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      loop = createFrameLoop(time => protect(() => office!.render(time, animated)));
      size = new ResizeObserver(resize); size.observe(element);
      visibility = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? false; configure(); }); visibility.observe(element);
      target.addEventListener("webglcontextlost", lost);
      document.addEventListener("visibilitychange", configure); motion.addEventListener("change", configure);
      resize(); configure();
      if (!disposed) { refresh.current = configure; setFailed(false); }
    } catch { fail(); }
    return release;
  }, [attempt]);
  useEffect(() => {
    if (!failed && retryFocus.current) { retryFocus.current = false; host.current?.focus({ preventScroll: true }); }
  }, [failed]);
  useEffect(() => { refresh.current?.(); }, [workState, selected]);
  useEffect(() => {
    const container = viewport.current, button = followedSeat.current;
    if (!container || !button || container.scrollWidth <= container.clientWidth) return;
    const view = container.getBoundingClientRect(), target = button.getBoundingClientRect();
    if (target.left >= view.left && target.right <= view.right) return;
    container.scrollTo({
      left: container.scrollLeft + (target.left + target.right - view.left - view.right) / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [selected, labels, failed]);
  const zh = language === "zh";
  const anchors = failed ? [
    ...seats.map(seat => ({ agent: seat.agent, ...floorPosition(seat.x, seat.z + 1.15), width: `min(146px, ${(officeRooms[seat.team].spacing || 4.7) * floorX * 0.91}%)` })),
    ...Object.entries(officeRooms).map(([team, room]) => ({ team, ...floorPosition(room.x - room.width / 2 + 0.28, room.z - 2.48) })),
  ] : labels;
  return <div ref={viewport} className={styles.viewport}>
    <div ref={host} role="group" lang={zh ? "zh-CN" : "en"} aria-label={zh ? "3D 投研作战室" : "3D research office"} tabIndex={-1}
      className={`${styles.scene} relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_top,#273b48_0%,#151f29_52%,#0d131b_100%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300`}>
    <div ref={canvasHost} aria-hidden="true" className="absolute inset-0" />
    {failed && <>
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs text-slate-300 lg:px-6">
        <p role="status">{zh ? "3D 视图暂不可用" : "3D view unavailable"}</p>
        <button type="button" onClick={() => { retryFocus.current = true; setAttempt(value => value + 1); }} className="rounded-md border border-slate-600 px-3 py-1.5 text-sky-200 hover:border-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{zh ? "重试 3D 视图" : "Retry 3D view"}</button>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {Object.entries(officeRooms).map(([team, room]) => {
          const point = floorPosition(room.x, room.z);
          return <div key={team} className={styles.floorRoom} style={{ left: `${point.left}%`, top: `${point.top}%`, width: `${room.width * floorX}%`, height: `${officeRoomDepth * floorZ}%`, borderColor: room.accent, backgroundColor: room.flooring }} />;
        })}
        {seats.map(seat => {
          const point = floorPosition(seat.x, seat.z - 0.68);
          return <div key={seat.agent} className={styles.floorDesk} data-working={seat.state === "in_progress"} style={{ left: `${point.left}%`, top: `${point.top}%` }}><span style={{ backgroundColor: officeColors[seat.state] }} /></div>;
        })}
      </div>
    </>}
      {anchors.map(label => {
        const position = { left: `${label.left}%`, top: `${label.top}%` };
        if ("team" in label) return <div key={label.team} aria-hidden="true" style={position}
          className="pointer-events-none absolute -translate-y-1/2 whitespace-nowrap rounded bg-[#101922]/95 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm">
          <span className="mr-2 inline-block h-2.5 w-0.5 rounded-full align-middle" style={{ backgroundColor: officeRooms[label.team].accent }} />
          {teamLabel(label.team, language)}
        </div>;
        const seat = seats.find(item => item.agent === label.agent);
        if (!seat) return null;
        const state = officeStatusLabel(seat.state, language);
        const active = seat.state === "in_progress", focused = selected === seat.agent;
        return <button key={label.agent} ref={focused ? followedSeat : undefined} type="button" disabled={seat.state === "not_selected"} onClick={() => onSelect(label.agent)}
          aria-label={`${seat.number}. ${agentLabel(label.agent, language)} · ${state}`} aria-current={focused || undefined} aria-haspopup="dialog" title={zh ? "查看研究与进展" : "View research and progress"}
          data-compact={!zh && (typeof label.width !== "number" || label.width < 100)}
          data-working={active} style={{ ...position, width: label.width, borderColor: active || focused ? officeColors[seat.state] : undefined }}
          className={`${styles.seat} absolute -translate-x-1/2 rounded-lg border border-white/15 bg-[#111a24] px-0.5 py-1.5 text-center text-[11px] shadow-md outline-none transition enabled:hover:border-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-100`}>
          <span className={`block [text-wrap:balance] ${active ? "font-bold text-white" : seat.state === "not_selected" ? "font-medium text-slate-400" : "font-medium text-slate-100"}`}>{agentLabel(label.agent, language)}</span>
          <OfficeStatus state={seat.state} language={language} className={`mt-1 text-[10px] ${active ? styles.workingStatus : "font-medium"}`} />
        </button>;
      })}
    </div>
  </div>;
}
