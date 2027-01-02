import { useState } from "react";
import { useTaskCenter } from "@/components/task-center/context";
import { localizedDecision } from "@/components/task-center/utils";
import { useTracking } from "./TrackingProvider";
import { focusLabel, rating, type Row } from "./model";
import { position, price, reasons, paceName } from "./labels";
import type { Text } from "./types";
import { Dialog, type ModalProps } from "./Dialog";
import { Agenda } from "./Agenda";
import { ResearchDetail } from "./ResearchDetail";

type Props = {
  t: Text;
  selected: string;
  select: (id: string) => void;
  edit: (row: Row) => void;
  journal: () => void;
  risk: () => void;
};
export function Watchlist({ t, selected, select, edit, journal, risk }: Props) {
  const { rows } = useTracking();
  const { settings } = useTaskCenter();
  const lang = settings.systemLanguage;
  function openStock(id: string) {
    select(id);
    if (window.innerWidth < 1024) document.getElementById("tracking-detail")?.scrollIntoView({ block: "start" });
  }
  const hasPrice = rows.some((r) => r.plan.quotes);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const filters = [
    ["all", t("全部", "All"), rows],
    ["pending", t("待看", "Pending"), rows.filter((r) => r.pending)],
    ["held", t("持仓", "Held"), rows.filter((r) => r.plan.held)],
    ["watch", t("自选", "Watching"), rows.filter((r) => !r.plan.held)],
  ] as const;
  const displayed = filters
    .find(([key]) => key === filter)![2]
    .filter(({ plan }) =>
      [plan.ticker, plan.name, plan.sector].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => Number(b.pending) - Number(a.pending) || Number(b.plan.held) - Number(a.plan.held));
  // Keep the reader on the same stock if a background update reorders the list.
  const [initial] = useState(() => displayed[0]?.plan.id);
  const active = displayed.find((r) => r.plan.id === (selected || initial)) || displayed[0];
  return (
    <div className="surface grid min-w-0 overflow-hidden lg:grid-cols-[1.38fr_minmax(400px,1fr)]">
      <section className="min-w-0 border-b border-white/10 lg:border-b-0 lg:border-r">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap gap-3 sm:gap-5">
            {filters.map(([key, label, items]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                aria-pressed={key === filter}
                className="inline-flex h-8 items-center gap-1 text-[13px] text-zinc-400 hover:text-white aria-pressed:text-gold"
              >
                {label} <span className="text-xs tabular-nums">{items.length}</span>
              </button>
            ))}
          </div>
          {rows.length > 5 && (
            <input
              type="search"
              className="h-8 w-36 rounded-md border border-white/10 bg-transparent px-2 text-[13px]"
              aria-label={t("搜索跟踪", "Search stocks")}
              placeholder={t("代码、名称、行业", "Filter stocks")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
        </div>
        <div className="hidden min-[420px]:grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-y border-white/10 bg-white/[.02] px-5 py-3 text-xs text-zinc-400 sm:grid-cols-[minmax(0,1.3fr)_0.85fr_1fr_1fr]">
          <span>{t("股票", "Stock")}</span>
          <span className="hidden text-right sm:block">
            {hasPrice ? t("收盘价", "Close") : t("回看", "Check-in")}
          </span>
          <span className="sm:pl-3">{t("报告评级", "Rating")}</span>
          <span>{t("关注重点", "Focus")}</span>
        </div>
        <div className="max-h-[60dvh] divide-y divide-white/[.07] overflow-y-auto lg:min-h-36">
          {displayed.map((r) => {
            const p = r.plan;
            const point = p.quote?.points.at(-1);
            const decision = localizedDecision(r.decision, lang);
            return (
              <button
                key={p.id}
                aria-pressed={p.id === active?.plan.id}
                onClick={() => openStock(p.id)}
                className="relative grid min-h-[80px] w-full grid-cols-[minmax(0,1fr)_auto] min-[420px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-5 py-3 text-left text-[13px] tabular-nums hover:bg-white/[.025] focus-visible:-outline-offset-2 aria-pressed:bg-white/[.055] aria-pressed:shadow-[inset_2px_0_0_#efc17b] sm:grid-cols-[minmax(0,1.3fr)_0.85fr_1fr_1fr]"
              >
                {r.pending && (
                  <span className="absolute left-2 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-gold">
                    <span className="sr-only">{t("待看", "Pending")}</span>
                  </span>
                )}
                <span className="min-w-0">
                  <strong className="block truncate text-sm font-medium">{p.ticker}</strong>
                  <span className="mt-1 block truncate text-xs text-zinc-400">
                    {p.demo ? t("虚构示例", "Fictional") : p.name || p.sector || position(p, t)}
                  </span>
                </span>
                <span className="hidden text-right sm:block">
                  {point
                    ? price(point.price)
                    : hasPrice
                      ? "—"
                      : p.paused
                        ? t("已暂停", "Paused")
                        : paceName(p.frequency, t)}
                  <span className="mt-1 block text-xs text-zinc-400">
                    {point?.date.slice(5) || (!hasPrice && !p.paused ? r.clock.nextSlot.slice(5) : "")}
                  </span>
                </span>
                <span className="col-span-2 flex flex-wrap items-baseline gap-x-2 break-words text-xs text-zinc-300 min-[420px]:col-span-1 min-[420px]:block min-[420px]:text-[13px] min-[420px]:text-zinc-100 sm:pl-3">
                  <span className="text-zinc-400 min-[420px]:hidden">{t("报告评级", "Rating")}</span>
                  {r.changed && (
                    <span className="text-zinc-400">{localizedDecision(rating(r.previous), lang)} → </span>
                  )}
                  {decision || "—"}
                  <span className="mt-1 block text-xs text-zinc-400">
                    {r.current ? (
                      <>
                        <span className="inline min-[420px]:hidden sm:inline">
                          {r.current.task.analysisDate.slice(0, 5)}
                        </span>
                        {r.current.task.analysisDate.slice(5)}
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                </span>
                <span className="col-start-2 row-start-1 text-right min-[420px]:col-auto min-[420px]:row-auto min-[420px]:text-left">
                  <span className={r.pending ? "text-gold" : "text-zinc-200"}>{focusLabel(r, t)}</span>
                  <span className="mt-1 block text-xs text-zinc-400">{position(p, t)}</span>
                </span>
              </button>
            );
          })}
          {!active && (
            <p className="px-5 py-10 text-center text-sm text-zinc-400">
              {t("当前筛选下没有股票", "No stocks in this view")}
            </p>
          )}
        </div>
        {filter === "all" && !query && <Agenda rows={rows} t={t} select={openStock} journal={journal} />}
      </section>
      <div id="tracking-detail" className="min-w-0 scroll-mt-36">
        {active ? (
          <ResearchDetail
            key={active.plan.id}
            row={active}
            edit={() => edit(active)}
            t={t}
            journal={journal}
            risk={risk}
          />
        ) : (
          <div className="grid h-full min-h-40 place-items-center text-sm text-zinc-400">
            {t("选择股票查看详情", "Select a stock for details")}
          </div>
        )}
      </div>
    </div>
  );
}

export function Brief({ t, close, pick }: ModalProps & { pick: (id: string) => void }) {
  const { rows } = useTracking();
  const { settings } = useTaskCenter();
  const pending = rows.filter((r) => r.pending).sort((a, b) => Number(b.plan.held) - Number(a.plan.held));
  return (
    <Dialog title={t("跟踪简报", "Watchlist brief")} t={t} close={close}>
      <div className="divide-y divide-white/10">
        {pending.map((r) => (
          <button
            className="block w-full space-y-2 py-4 text-left hover:text-gold"
            key={r.plan.id}
            onClick={() => pick(r.plan.id)}
          >
            <span className="flex flex-wrap justify-between gap-2">
              <strong className="font-medium">
                {r.plan.ticker} · {position(r.plan, t)}
              </strong>
              <span className="text-gold">{focusLabel(r, t)}</span>
            </span>
            <span className="block text-[13px] leading-6 text-zinc-300">
              {reasons(r, t).join(" · ")}
              {r.plan.quote?.crossed && ` · ${r.plan.quote.crossed.date} ${price(r.plan.quote.crossed.price)}`}
            </span>
            {r.current && (
              <span className="block text-xs text-zinc-400">
                {r.current.task.analysisDate} · {t("报告评级", "Rating")}{" "}
                {r.changed && `${localizedDecision(rating(r.previous), settings.systemLanguage)} → `}
                {localizedDecision(r.decision, settings.systemLanguage) || "—"}
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] leading-6 text-zinc-400">
        {t(
          `共跟踪 ${rows.length} 只，${pending.length} 只待查看。行情与报告分别更新。`,
          `Tracking ${rows.length} stocks, ${pending.length} pending. Prices and reports update separately.`,
        )}
      </p>
    </Dialog>
  );
}
