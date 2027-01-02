import { useState } from "react";
import { exposures, weightOf } from "./model";
import { useTracking } from "./TrackingProvider";
import type { Text } from "./types";

export function Exposure({ t, onPick }: { t: Text; onPick: (id: string) => void }) {
  const { book, save } = useTracking();
  const [busy, setBusy] = useState(false);
  const held = book.plans.filter((p) => p.held && !p.demo);
  const known = held.filter((p) => p.weight);
  const groups = exposures(held);
  return (
    <section className="grid items-start gap-8 border-t border-white/10 pt-6 text-sm md:grid-cols-[1.65fr_1fr]">
      <div>
        <h2 className="text-lg font-medium">{t("行业集中度", "Sector exposure")}</h2>
        <p className="mt-2 text-zinc-400">
          {t(
            `${held.length} 只持仓，${known.length} 只已填占比，合计 ${weightOf(known)}%`,
            `${known.length} of ${held.length} holdings have weights · ${weightOf(known)}% of portfolio`,
          )}
        </p>
        {!held.length && (
          <p className="py-8 leading-6 text-zinc-400">
            {t(
              "在跟踪设置里选择「已持有」并填写行业与占比。示例股票不计入组合。",
              "Mark a stock as held and add its sector and weight. Demo stocks are excluded.",
            )}
          </p>
        )}
        {groups.map(({ key, items, total, partial }) => {
          const atLimit = !!key && book.limit !== null && total >= book.limit;
          return (
            <div key={key} className="mt-6 border-t border-white/10 pt-5">
              <div className="flex justify-between gap-3">
                <strong className="break-all font-medium">
                  {items[0].sector || t("行业未填写", "Unclassified")}
                </strong>
                <span className={atLimit ? "text-amber-200" : ""}>
                  {atLimit ? t("已达上限 · ", "At limit · ") : ""}
                  {total ? `${partial ? "≥ " : ""}${total}%` : t("权重未知", "Unknown weight")}
                </span>
              </div>
              <div className="relative my-4 h-2 rounded bg-white/10">
                <div
                  className={`h-full rounded ${atLimit ? "bg-gold" : "bg-zinc-400"}`}
                  style={{ width: `${total}%` }}
                />
                {key && book.limit !== null && (
                  <i className="absolute -top-1 h-4 border-l border-white" style={{ left: `${book.limit}%` }} />
                )}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {items.map((p) => (
                  <button
                    key={p.id}
                    className="min-h-8 text-[13px] text-zinc-300 hover:text-gold"
                    onClick={() => onPick(p.id)}
                  >
                    {p.ticker} · {p.weight ? `${p.weight}%` : "—"} ↗
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <form
        className="surface space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const limit = Number(new FormData(e.currentTarget).get("limit")) || null;
          setBusy(true);
          await save((current) => ({ ...current, limit }));
          setBusy(false);
        }}
      >
        <label className="field-label block">
          {t("单一行业上限 (%)", "Sector limit (%)")}
          <input
            name="limit"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            className="field-input"
            placeholder={t("留空取消上限", "Leave blank to remove")}
            defaultValue={book.limit ?? ""}
          />
        </label>
        <p className="text-[13px] leading-6 text-zinc-400">
          {t(
            "使用手动填写的权重，不随股价浮动。未填行业的持仓不参与上限检查，未知仓位不作现金处理。",
            "Weights are manual. Unclassified positions are excluded from limit checks. Unknown weights are not cash.",
          )}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400" role="status">
            {book.limit ? t(`当前上限 ${book.limit}%`, `Current limit ${book.limit}%`) : t("未设置", "No limit")}
          </span>
          <button disabled={busy} className="vercel-button-secondary">
            {t("保存上限", "Save limit")}
          </button>
        </div>
      </form>
    </section>
  );
}
