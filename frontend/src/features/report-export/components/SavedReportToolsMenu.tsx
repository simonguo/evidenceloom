"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef } from "react";
import type { SystemLanguage } from "@/lib/types";

export type SavedReportView = "reading" | "technical" | "numeric" | "comparison";
export const savedReportTools = [
  { view: "comparison", id: "selected-report-comparison", zh: "对比报告", en: "Compare reports" },
  { view: "numeric", id: "selected-report-review", zh: "数值审阅", en: "Numeric review" },
  { view: "technical", id: "selected-report-evidence", zh: "技术详情", en: "Technical details" },
] as const;

export function SavedReportToolsMenu({ language, onSelect }: {
  language: SystemLanguage; onSelect: (view: SavedReportView) => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (menu.current && event.target instanceof Node && !menu.current.contains(event.target)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return <details ref={menu} className="relative" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
  }} onKeyDown={(event) => {
    if (event.key === "Escape") {
      event.preventDefault(); event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus();
    }
  }}>
    <summary aria-label={language === "zh" ? "更多报告操作" : "More report actions"} className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-md border border-zinc-700 px-3 text-sm text-zinc-200 hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 [&::-webkit-details-marker]:hidden">
      <MoreHorizontal className="size-4" aria-hidden="true" />{language === "zh" ? "更多" : "More"}
    </summary>
    <nav aria-label={language === "zh" ? "所选报告导览" : "Selected report navigation"} className="absolute right-0 z-20 mt-2 min-w-40 rounded-lg border border-zinc-700 bg-zinc-950 p-1 shadow-xl">
      {savedReportTools.map(tool => <a key={tool.view} href={`#${tool.id}`} onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (menu.current) menu.current.open = false;
        onSelect(tool.view);
      }} className="block rounded px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">{tool[language]}</a>)}
    </nav>
  </details>;
}
