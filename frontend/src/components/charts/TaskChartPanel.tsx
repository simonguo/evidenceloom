"use client";

import dynamic from "next/dynamic";
import { Loader2, RefreshCw } from "lucide-react";
import type { SystemLanguage } from "@/lib/types";
import type { ChartSnapshot } from "./lib/chart-resource";

const CandlestickChart = dynamic(() => import("./CandlestickChart").then(module => module.CandlestickChart), {
  ssr: false,
  loading: () => <div role="status" className="flex h-[360px] items-center justify-center"><Loader2 aria-label="Loading chart" className="size-5 animate-spin text-zinc-400" /></div>,
});

export function TaskChartPanel({ chart, date, language }: {
  chart: ChartSnapshot & { refresh: () => void }; date: string; language: SystemLanguage;
}) {
  const zh = language === "zh";
  const loading = chart.phase === "idle" || chart.phase === "loading";
  const hasData = chart.data.length > 0;
  return <section className="mt-5 space-y-3" aria-label={zh ? "历史行情" : "Historical prices"} aria-busy={loading}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-zinc-500">{zh ? `研究日期 ${date}` : `Research date ${date}`}</p>
      <button type="button" disabled={loading} onClick={chart.refresh} className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-900 disabled:opacity-50">
        <RefreshCw aria-hidden="true" className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        {loading ? (zh ? "正在加载…" : "Loading…") : chart.phase === "error" ? (zh ? "重试" : "Retry") : (zh ? "刷新行情" : "Refresh prices")}
      </button>
    </div>
    {chart.error && <p role="alert" className="rounded-lg border border-amber-900/50 bg-amber-950/20 p-4 text-sm leading-6 text-amber-200">
      {hasData ? (zh ? "刷新失败，仍显示上次加载的行情：" : "Refresh failed; showing previously loaded prices: ") : (zh ? "暂时无法加载 K 线图：" : "Unable to load prices: ")}{chart.error}
    </p>}
    {hasData ? <CandlestickChart data={chart.data} /> : loading ? <div role="status" className="flex h-[360px] items-center justify-center rounded-lg border border-zinc-900 bg-zinc-950 text-sm text-zinc-500">
      <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />{zh ? "正在加载 K 线数据…" : "Loading price data…"}
    </div> : !chart.error && <p className="rounded-lg border border-zinc-900 bg-zinc-950/50 p-4 text-sm text-zinc-500">{zh ? "暂无可展示的 K 线数据。" : "No price data is available."}</p>}
  </section>;
}
