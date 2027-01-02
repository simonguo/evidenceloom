import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { price } from "./labels";
import type { Plan, Point, Text } from "./types";

function History({ points, level, t }: { points: Point[]; level: number | null; t: Text }) {
  const [cursor, setCursor] = useState<number>();
  const [range, setRange] = useState(points.length > 5 ? 20 : 5);
  const data = points.slice(-range);
  const i = Math.min(cursor ?? data.length - 1, data.length - 1);
  const { price: value, date } = data[i];
  const change = i > 0 ? (value / data[i - 1].price - 1) * 100 : null;
  const prices = data.map((p) => p.price);
  const high = Math.max(...prices),
    low = Math.min(...prices);
  const x = (index: number) => (index * 440) / Math.max(1, data.length - 1);
  const y = (n: number) => (high === low ? 60 : 112 - ((n - low) * 104) / (high - low));
  return (
    <div className="space-y-3 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-medium text-white">{price(value)}</span>
          {change !== null && (
            <span
              className={change < 0 ? "text-rose-300" : "text-emerald-300"}
              title={t("较前一收盘价", "From prior close")}
            >
              {change > 0 ? "+" : ""}
              {change.toFixed(2)}%
            </span>
          )}
        </div>
        <div>
          {[5, 20, 60]
            .filter((n) => n === 5 || (data.length > 0 && points.length > (n === 20 ? 5 : 20)))
            .map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={range === n}
                className="min-h-8 px-2 text-xs text-zinc-400 hover:text-white aria-pressed:text-gold"
                onClick={() => {
                  setCursor(undefined);
                  setRange(n);
                }}
              >
                {n}
                {t("日", "D")}
              </button>
            ))}
        </div>
      </div>
      {data.length > 1 && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={t("收盘价历史", "Closing prices")}
          aria-valuemin={1}
          aria-valuemax={data.length}
          aria-valuenow={i + 1}
          aria-valuetext={`${date} · ${price(value)}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              setCursor(Math.max(0, Math.min(data.length - 1, i + (e.key === "ArrowLeft" ? -1 : 1))));
            }
          }}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setCursor(Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (data.length - 1))));
          }}
          onPointerLeave={() => setCursor(undefined)}
          onBlur={() => setCursor(undefined)}
          className="cursor-crosshair"
        >
          <svg
            className="h-28 w-full overflow-visible"
            preserveAspectRatio="none"
            aria-hidden="true"
            viewBox="0 0 440 120"
          >
            {[8, 60, 112].map((h) => (
              <path key={h} d={`M0 ${h}H440`} stroke="white" opacity=".1" strokeDasharray="3 4" />
            ))}
            {level !== null && level >= low && level <= high && (
              <path d={`M0 ${y(level)}H440`} stroke="#eee" strokeDasharray="6 4" opacity=".6" />
            )}
            <polyline
              points={data.map((p, j) => `${x(j)},${y(p.price)}`).join(" ")}
              stroke="#efc17b"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              fill="none"
            />
            {cursor !== undefined && <path d={`M${x(i)} 0V120`} stroke="#888" />}
            <circle cx={x(i)} cy={y(value)} r="3.5" fill="#efc17b" />
          </svg>
        </div>
      )}
      <div className="flex flex-wrap justify-between gap-1 text-xs text-zinc-400">
        <span>
          {t("收盘", "Close")} · {date}
        </span>
        <span>
          {data.length}
          {t(" 个交易日", " sessions")} · {price(low)} – {price(high)}
        </span>
      </div>
    </div>
  );
}
export function PriceHistory({
  plan,
  t,
  checking,
  disabled,
  refresh,
}: {
  plan: Plan;
  t: Text;
  checking: boolean;
  disabled: boolean;
  refresh: () => void;
}) {
  const q = plan.quote;
  return (
    <section className="space-y-3 border-b border-white/10 py-4 text-[13px]">
      {!!q?.points.length && <History points={q.points} level={plan.level} t={t} />}
      {q?.crossed && (
        <p className="text-gold">
          {q.crossed.date} · {price(q.crossed.price)}{" "}
          {plan.direction === "above" ? t("上穿", "crossed above") : t("下穿", "crossed below")} {price(plan.level!)}
        </p>
      )}
      {q?.status === "unavailable" && (
        <p className="text-amber-200">{t("行情检查失败，未更新价格", "Price check failed. No update.")}</p>
      )}
      {q?.status === "delayed" && (
        <p className="text-amber-200">
          {t(
            "未取得当日收盘价，可能休市、停牌或数据延迟",
            "No close for this checkpoint. Market closure, halt or delayed data possible.",
          )}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span>
          {q
            ? `${t("检查时间", "Checked")} · ${new Date(q.checkedAt).toLocaleString()}`
            : t("尚未检查行情", "Price not checked yet")}
        </span>
        <button
          disabled={disabled}
          onClick={refresh}
          className="inline-flex min-h-8 items-center gap-2 text-zinc-300 hover:text-white disabled:text-zinc-400"
        >
          <RefreshCw className={`size-4 ${checking ? "motion-safe:animate-spin" : ""}`} />
          {checking ? t("检查中", "Checking") : t("更新行情", "Refresh price")}
        </button>
      </div>
    </section>
  );
}
