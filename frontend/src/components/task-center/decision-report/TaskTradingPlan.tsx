"use client";

import { useState } from "react";
import type { SystemLanguage } from "@/lib/types";
import { ReportMarkdown } from "../components/ReportMarkdown";

export function TaskTradingPlan({ content, language }: { content: string; language: SystemLanguage }) {
  const [reading, setReading] = useState({ content, open: false });
  if (reading.content !== content) setReading({ content, open: false });
  const open = reading.content === content && reading.open;
  return <details open={open} onToggle={event => {
    const next = event.currentTarget.open;
    setReading(previous => previous.content === content && previous.open === next ? previous : { content, open: next });
  }} className="rounded-xl border border-zinc-800 p-5">
    <summary className="cursor-pointer text-sm font-medium text-zinc-200 focus-visible:outline focus-visible:outline-offset-4">{language === "zh" ? "交易计划" : "Trading plan"}</summary>
    {open && <div className="mt-5"><ReportMarkdown content={content} /></div>}
  </details>;
}
