"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { createTranslator } from "@/lib/i18n";
import { taskDetailHref } from "../utils";
import { useModalDialog } from "./useModalDialog";
import { matchesInstrument } from "../task-list/research-workspace";

type SearchProps = { tasks: AnalysisTask[]; language: SystemLanguage };

export function ResearchSearch(props: SearchProps) {
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState("Ctrl K");
  const label = props.language === "zh" ? "搜索研究记录" : "Search research";
  useEffect(() => {
    if (/Mac|iPad|iPhone/.test(navigator.platform)) setShortcut("⌘ K");
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return <>
    <button type="button" aria-label={`${label} ${shortcut}`} aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" onClick={() => setOpen(true)}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-transparent px-2 text-zinc-400 transition-colors hover:text-white md:border-white/10 md:bg-white/[0.035] md:px-3">
      <Search className="size-4" />
      <span className="hidden text-[13px] xl:block">{label}</span>
      <kbd aria-hidden="true" className="ml-6 hidden rounded border border-white/10 px-1.5 font-sans text-[11px] xl:block">{shortcut}</kbd>
    </button>
    {open && <SearchDialog {...props} close={() => setOpen(false)} />}
  </>;
}

function SearchDialog({ tasks, language, close }: SearchProps & { close: () => void }) {
  const dialog = useModalDialog();
  const [query, setQuery] = useState("");
  const t = createTranslator(language);
  const normalized = query.trim().toLowerCase();
  const results: AnalysisTask[] = [];
  const seen = new Set<string>();
  for (const task of tasks) {
    if (!normalized && (seen.has(task.ticker) || task.origin === "demo")) continue;
    if (!matchesInstrument(task, normalized)) continue;
    seen.add(task.ticker);
    results.push(task);
    if (results.length === 8) break;
  }
  return <dialog ref={dialog} aria-label={t("taskSearch")} onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}
    className="surface mx-auto mt-[12dvh] w-[min(560px,92vw)] p-0 text-zinc-100 shadow-2xl backdrop:bg-black/70">
    <div className="max-h-[75dvh] overflow-auto" onKeyDown={event => {
      if (event.nativeEvent.isComposing || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
      const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input, a"));
      const index = items.indexOf(event.target as HTMLElement);
      if (index < 0 || items.length < 2) return;
      event.preventDefault();
      items[(index + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length].focus();
    }}>
      <div className="flex items-center gap-3 border-b border-white/10 px-4">
        <Search className="size-5 text-gold" />
        <input autoFocus type="search" aria-label={t("taskSearch")} value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            const first = dialog.current?.querySelector("a");
            if (event.key === "Enter") first?.click();
          }}
          placeholder={t("taskSearchPlaceholder")} className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:outline-none" />
        <button type="button" aria-label={t("dismiss")} className="p-1 text-zinc-400 hover:text-white" onClick={close}><X className="size-4" /></button>
      </div>
      <div className="p-2">
        <p className="px-3 py-2 text-xs text-zinc-400">{normalized ? t("workspaceResearchLibrary") : t("recentInstruments")}</p>
        {results.map(task => <Link key={task.id} href={taskDetailHref(task.id)} prefetch={false} onClick={close}
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/5 focus:bg-white/5">
          <strong>{task.ticker}</strong><span className="flex-1 truncate text-zinc-400">{task.instrumentName}</span>
          <time className="text-xs tabular-nums text-zinc-400">{task.analysisDate}</time><ArrowUpRight className="size-4 text-gold" />
        </Link>)}
        {!results.length && <p className="p-4 text-center text-sm text-zinc-400">{normalized ? t("noMatchingTasks") : language === "zh" ? "暂无最近研究的标的" : "No recent instruments"}</p>}
      </div>
    </div>
  </dialog>;
}
