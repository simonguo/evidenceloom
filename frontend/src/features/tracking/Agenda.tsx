import { useTracking } from "./TrackingProvider";
import { marketName, price } from "./labels";
import type { Row } from "./model";
import type { Text } from "./types";

export function Agenda({
  rows,
  t,
  select,
  journal,
}: {
  rows: Row[];
  t: Text;
  select: (id: string) => void;
  journal: () => void;
}) {
  const { book } = useTracking();
  const linked = new Set(rows.map((row) => row.plan.taskId));
  const reminders = book.entries
    .filter((e) => e.due && !e.review && linked.has(e.taskId))
    .map((e) => ({
      key: e.id,
      date: e.due,
      label: t("决策复盘", "Review decision"),
      ticker: e.ticker,
      open: journal,
    }));
  const items = rows
    .filter((r) => !r.plan.paused && r.current && r.clock.nextSlot)
    .map(({ plan, clock }) => ({
      key: plan.id,
      date: clock.nextSlot,
      label: `${marketName(plan.market, t)} ${clock.time} · ${t("简报", "Brief")}`,
      ticker: plan.ticker,
      open: () => select(plan.id),
    }));
  const next = [...reminders, ...items].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const levels = rows.filter((r) => r.plan.level && !r.plan.paused && r.current);
  if (!next.length && !levels.length) return null;
  return (
    <section className="border-t border-white/10 px-5 py-5 text-[13px]">
      <h3 className="mb-3 text-sm font-medium">{t("回看安排", "Upcoming reviews")}</h3>
      {next.map((item) => (
        <button
          type="button"
          onClick={item.open}
          key={item.key}
          className="grid min-h-10 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 py-1.5 text-left text-zinc-400 hover:text-white min-[480px]:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6"
        >
          <time className="tabular-nums">{item.date}</time>
          <span className="truncate text-zinc-200">{item.ticker}</span>
          <span className="col-span-2 text-xs min-[480px]:col-span-1 min-[480px]:text-right">{item.label}</span>
        </button>
      ))}
      {levels.map(({ plan: p }) => (
        <button
          key={`level-${p.id}`}
          className="mt-2 flex min-h-9 w-full items-center justify-between gap-3 text-zinc-400 hover:text-white"
          onClick={() => select(p.id)}
        >
          <span>{p.ticker}</span>
          <span>
            {p.direction === "above"
              ? t("收盘价上穿", "Close crosses above")
              : t("收盘价下穿", "Close crosses below")}{" "}
            {price(p.level!)}
          </span>
        </button>
      ))}
    </section>
  );
}
