import { useState, type FormEvent } from "react";
import { Dialog, type ModalProps } from "./Dialog";
import { marketName, paceName } from "./labels";
import { schedule } from "./calendar";
import { createPlan, revisePlan, upsert, versions } from "./model";
import { frequencies, markets, type Plan, type Source } from "./types";
import { useTracking } from "./TrackingProvider";

export function PlanDialog({
  source,
  plan,
  t,
  close,
  done,
}: ModalProps & { source?: Source; plan?: Plan; done: (id: string) => void }) {
  const { now, book, save, desktop } = useTracking();
  const [draft, setDraft] = useState(() => plan ?? createPlan(source!, new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState(false);
  const clock = schedule(draft.market, draft.frequency, now);
  const patch = (p: Partial<Plan>) => setDraft((old) => ({ ...old, ...p }));
  const latest = source && versions(source.task)[0];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const num = (key: string) => (data.get(key) ? Number(data.get(key)) : null);
    const updates = {
      ...draft,
      weight: draft.held ? num("weight") : null,
      level: draft.quotes ? num("level") : null,
      sector: String(data.get("sector") || "").trim(),
      note: String(data.get("note") || "").trim(),
    };
    if (!remove) {
      try {
        upsert(book, updates);
      } catch (err) {
        setError(
          err instanceof Error && err.message === "duplicate"
            ? t("该股票已有跟踪计划", "This stock is already tracked")
            : t("已填持仓合计超过 100%，请检查组合占比", "Known weights exceed 100%. Check the position weight."),
        );
        return;
      }
    }
    setBusy(true);
    const ok = await save((current) => {
      if (remove) return { ...current, plans: current.plans.filter((p) => p.id !== draft.id) };
      const existing = current.plans.find((p) => p.id === draft.id);
      if (plan && !existing) throw Error("Plan has changed");
      return upsert(current, revisePlan(existing ?? draft, updates, new Date()));
    });
    if (ok) done(remove ? "" : draft.id);
    else {
      setBusy(false);
      setError(t("未能确认保存，请重新载入", "Could not confirm the save. Reload tracking."));
    }
  }
  return (
    <Dialog
      title={
        remove
          ? t("停止跟踪", "Stop tracking")
          : plan
            ? t("跟踪设置", "Tracking settings")
            : t("添加跟踪", "Track a stock")
      }
      t={t}
      close={close}
      busy={busy}
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <strong className="text-lg font-semibold">{draft.ticker}</strong>
          <span className="break-all text-zinc-400">{draft.name}</span>
          {source && (
            <span className="text-xs text-zinc-400">
              {source.version.task.analysisDate} · v{source.version.versionNumber}
            </span>
          )}
        </div>
        {remove && (
          <p className="leading-6 text-zinc-300">
            {t(
              "将删除此股票的提醒、跟踪笔记与持仓设置。研究报告及决策日志会保留。",
              "This removes alerts, tracking notes and position settings. Reports and journal entries are retained.",
            )}
          </p>
        )}
        <fieldset className="space-y-5" hidden={remove} disabled={remove}>
          {source && source.version.id !== latest?.id && (
            <p className="text-xs text-gold">
              {t(
                "选中的是历史版本。将保留此版本作参考，同时显示同一任务最近的报告。",
                "This is a historical report. It stays as the baseline alongside the most recent report.",
              )}
            </p>
          )}
          {draft.demo && (
            <p className="text-xs leading-5 text-gold">
              {t(
                "虚构示例，使用模拟仓位，不计入组合，不请求行情。",
                "Fictional example. Excluded from portfolio totals and market requests.",
              )}
            </p>
          )}
          <div role="group" aria-label={t("持仓状态", "Position")} className="flex gap-1 rounded-lg bg-black/25 p-1">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={draft.held === value}
                onClick={() => patch({ held: value })}
                className="h-9 flex-1 rounded-md text-zinc-400 aria-pressed:bg-white/10 aria-pressed:text-white"
              >
                {value ? t("已持有", "Holding") : t("仅观察", "Watching")}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {draft.held && (
              <label className="field-label">
                {t("组合占比 (%)", "Weight (%)")}
                <input
                  name="weight"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="100"
                  defaultValue={draft.weight ?? ""}
                  className="field-input"
                  placeholder={t("选填", "Optional")}
                />
              </label>
            )}
            <label className={draft.held ? "field-label" : "field-label col-span-2"}>
              {t("行业", "Sector")}
              <input
                name="sector"
                maxLength={40}
                className="field-input"
                defaultValue={draft.sector}
                list="tracking-sectors"
                placeholder={t("选填", "Optional")}
              />
            </label>
            <datalist id="tracking-sectors">
              {[...new Set(book.plans.map((p) => p.sector).filter(Boolean))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </datalist>
            <label className="field-label">
              {t("简报频率", "Check-in")}
              <select
                value={draft.frequency}
                onChange={(e) => patch({ frequency: e.target.value as Plan["frequency"] })}
                className="field-input"
              >
                {frequencies.map((k) => (
                  <option value={k} key={k}>
                    {paceName(k, t)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              {t("时区", "Time zone")}
              <select
                value={draft.market}
                onChange={(e) => patch({ market: e.target.value as Plan["market"] })}
                className="field-input"
              >
                {markets.map((k) => (
                  <option key={k} value={k}>
                    {marketName(k, t)} · {k === "Shanghai" ? "15:30" : "16:30"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field-label block">
            {t("我的关注点", "What to watch")}
            <textarea
              className="field-input h-20 resize-y py-3 leading-5"
              name="note"
              defaultValue={draft.note}
              maxLength={600}
              placeholder={t("下次看报告时，要验证什么？", "What would change your view?")}
            />
          </label>
          {desktop && !draft.demo && (
            <div className="space-y-3">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="toggle-switch"
                  checked={draft.quotes}
                  onChange={(e) => patch({ quotes: e.target.checked })}
                />
                {t("工作日收盘后检查行情", "Check prices after each weekday close")}
              </label>
              {draft.quotes && (
                <div className="grid grid-cols-2 gap-4">
                  <label className="field-label">
                    {t("价格提醒", "Trigger")}
                    <select
                      className="field-input"
                      value={draft.direction}
                      onChange={(e) => patch({ direction: e.target.value as Plan["direction"] })}
                    >
                      <option value="above">{t("收盘价上穿", "Crosses above")}</option>
                      <option value="below">{t("收盘价下穿", "Crosses below")}</option>
                    </select>
                  </label>
                  <label className="field-label">
                    {t("提醒价格", "Price level")}
                    <input
                      name="level"
                      type="number"
                      min="0.000001"
                      max="1000000000"
                      step="any"
                      defaultValue={draft.level ?? ""}
                      className="field-input"
                      placeholder={t("选填", "Optional")}
                    />
                  </label>
                </div>
              )}
              {draft.quotes && (
                <p className="text-xs leading-5 text-zinc-400">
                  {t(
                    "会向 K 线行情源请求此代码，沿用数据源的价格口径，可能产生数据服务费用。",
                    "Requests this symbol from your chart provider using its pricing basis. Data fees may apply.",
                  )}
                </p>
              )}
            </div>
          )}
          <p className="text-xs leading-5 text-zinc-400">
            {draft.paused
              ? t("已暂停自动检查", "Checks paused")
              : clock.nextSlot
                ? `${t("下次简报", "Next brief")} · ${clock.nextSlot} ${clock.time}  `
                : t("有变化时提醒。", "Alerts on changes. ")}
            {t(
              "仅在应用内提醒，重新打开时补查。不自动调用模型。",
              "In-app only. Checks resume on open. No automatic model calls.",
            )}
          </p>
        </fieldset>
        {error && (
          <p role="alert" className="text-rose-300">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {plan && !remove && (
            <button
              type="button"
              disabled={busy}
              className="mr-auto py-2 text-[13px] text-rose-300"
              onClick={() => setRemove(true)}
            >
              {t("停止跟踪", "Stop tracking")}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            className="vercel-button-secondary"
            onClick={() => (remove ? setRemove(false) : close())}
          >
            {t("取消", "Cancel")}
          </button>
          <button type="submit" disabled={busy} className={remove ? "vercel-button-danger" : "vercel-button"}>
            {remove ? t("确认停止", "Confirm") : plan ? t("保存", "Save") : t("开始跟踪", "Start tracking")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
