import { useId, useState } from "react";
import { ArrowUpRight, Sailboat } from "lucide-react";
import type { SystemLanguage } from "@/lib/types";

// Illustrative intraday samples for the fictional EVDM.TEST case only.
// The published example gives a 20-session range and a final close, not daily history.
const sessions = [
  ["01/20", 41.64, 41.79, 41.65, 41.82, 41.89],
  ["01/21", 41.81, 41.51, 41.62, 41.49, 41.27],
  ["01/22", 41.32, 41.20, 41.42, 41.53, 41.48],
  ["01/23", 41.64, 41.88, 41.76, 42.11, 42.28],
  ["01/24", 42.22, 42.36, 42.07, 42.18, 42.02],
  ["01/27", 42.27, 42.64, 42.59, 42.92, 43.03],
  ["01/28", 42.78, 42.84, 42.66, 42.39, 42.46],
  ["01/29", 42.21, 42.36, 42.03, 41.92, 42.11],
  ["01/30", 42.15, 42.38, 42.29, 42.43, 42.67],
  ["01/31", 42.63, 42.85, 42.77, 43.11, 43.24],
  ["02/03", 43.53, 43.28, 43.47, 43.36, 43.03],
  ["02/04", 43.11, 42.85, 42.98, 43.27, 43.32],
  ["02/05", 43.67, 43.56, 43.96, 43.87, 44.10],
  ["02/06", 43.96, 43.62, 43.74, 43.49, 43.31],
  ["02/07", 43.42, 43.22, 42.83, 42.77, 42.89],
  ["02/10", 42.55, 42.65, 42.26, 42.44, 42.28],
  ["02/11", 42.61, 42.77, 42.59, 42.98, 43.02],
  ["02/12", 42.76, 42.82, 42.46, 42.55, 42.39],
  ["02/13", 42.23, 42.36, 42.12, 41.96, 42.08],
  ["02/14", 42.28, 42.17, 42.42, 42.37, 42.60],
] as const;
const samples = sessions.flatMap(([date, ...prices]) => prices.map(price => ({ date, price })));
const close = samples[samples.length - 1].price;
const change = close - sessions[sessions.length - 2][5];
const ticks = [44, 43, 42, 41];
const y = (price: number) => (44.3 - price) / 3.3 * 100;
const series = [5, 10, 20].map(days => {
  const points = samples.slice(-days * 5);
  const line = points.map(({ price }, i) => `${i === 0 ? "M" : "L"}${(i * 600 / (points.length - 1)).toFixed(1)} ${y(price).toFixed(2)}`).join("");
  return { days, points, line };
});

export function ExampleChart({ language }: { language: SystemLanguage }) {
  const zh = language === "zh";
  const fill = useId();
  const [range, setRange] = useState(series[2]);
  const [cursor, setCursor] = useState<number | null>(null);
  const { points, line } = range;
  const last = points.length - 1;
  const index = cursor ?? last;
  const sample = points[index];
  const left = 100 * index / last;
  return <div className="min-w-0 px-5 py-5 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-[#243c58] text-[#b3d5ff]"><Sailboat className="size-5" aria-hidden="true" /></span>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-base font-semibold text-white">{zh ? "星帆材料" : "Vela Meridian Materials"}</h3>
          <span className="text-xs font-medium tracking-wide text-zinc-400">EVDM.TEST</span>
        </div>
      </div>
      <time dateTime="2025-02-14" className="text-xs tabular-nums text-zinc-400">{zh ? "模拟走势" : "Simulated chart"} · 2025-02-14</time>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-baseline gap-1.5 tabular-nums sm:gap-2.5">
        <strong className="text-2xl font-semibold sm:text-[28px] leading-9 tracking-tight">{close.toFixed(2)}</strong>
        <span className="inline-flex items-center text-xs font-medium text-emerald-400 sm:text-[13px]" title={zh ? "较前一日收盘" : "From the previous close"}>
          <ArrowUpRight className="mr-0.5 size-4" />+{change.toFixed(2)} <span className="ml-2">+{(change / (close - change) * 100).toFixed(2)}%</span>
        </span>
      </div>
      <div className="flex gap-0.5 sm:gap-1" role="group" aria-label={zh ? "图表范围" : "Chart range"}>
        {series.map(item => <button key={item.days} type="button" aria-pressed={range === item}
          onClick={() => { setCursor(null); setRange(item); }}
          className="rounded-md px-2 py-1.5 sm:px-2.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 aria-pressed:bg-gold/10 aria-pressed:text-gold">
          {item.days}{zh ? "日" : "D"}
        </button>)}
      </div>
    </div>
    <div className="relative mb-6 mr-11 mt-4 h-36 select-none text-[11px] tabular-nums text-zinc-400 sm:h-40">
      {ticks.map(price => <div key={price} className="absolute w-full border-t border-dashed border-white/10" style={{ top: y(price) + "%" }}>
        <span className="absolute -right-11 -translate-y-1/2">{price.toFixed(2)}</span>
      </div>)}
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 600 100" preserveAspectRatio="none">
        <defs><linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#eab465" stopOpacity=".32" /><stop offset="1" stopColor="#eab465" stopOpacity=".015" />
        </linearGradient></defs>
        <path d={line + "L600 100H0Z"} fill={`url(#${fill})`} />
        <path d={line} fill="none" stroke="#f0be73" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {[0, 0.25, 0.5, 0.75, 1].map(fraction => <span key={fraction} className="absolute top-full mt-2"
        style={{ left: fraction * 100 + "%", transform: `translateX(-${fraction * 100}%)` }}>{points[Math.round(last * fraction)].date}</span>)}
      {cursor !== null && <>
        <div className="absolute inset-y-0 border-l border-dashed border-gold/70" style={{ left: left + "%" }} />
        <div className="absolute -top-1 z-10 rounded bg-zinc-800 px-2 py-1 text-xs text-white shadow-lg" style={{ left: `clamp(0px, calc(${left}% - 50px), 100% - 100px)` }}>
          {sample.date} · {sample.price.toFixed(2)}
        </div>
      </>}
      <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#14171b] bg-gold ring-4 ring-gold/15" style={{ left: left + "%", top: y(sample.price) + "%" }} />
      <input type="range" min={0} max={last} value={index} aria-label={zh ? "虚构价格走势" : "Illustrative fictional prices"}
        aria-valuetext={`${sample.date} · ${sample.price.toFixed(2)}`} onChange={event => setCursor(+event.target.value)}
        onPointerMove={event => {
          if (event.pointerType !== "mouse") return;
          const rect = event.currentTarget.getBoundingClientRect();
          setCursor(Math.min(last, Math.max(0, Math.round((event.clientX - rect.left) / rect.width * last))));
        }}
        onBlur={() => setCursor(null)} onPointerLeave={() => setCursor(null)}
        className="absolute inset-0 h-full w-full cursor-crosshair appearance-none bg-transparent text-transparent [&::-webkit-slider-thumb]:opacity-0 [&::-moz-range-thumb]:opacity-0" />
    </div>
  </div>;
}
