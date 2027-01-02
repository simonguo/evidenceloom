import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useTaskCenter } from "@/components/task-center/context";
import { localizedDecision, reportHref } from "@/components/task-center/utils";
import { localResearchDate } from "@/lib/analysis";
import { shift } from "./calendar";
import { useTracking } from "./TrackingProvider";
import { acknowledge, rating, versions, type Row } from "./model";
import { Dialog, type ModalProps } from "./Dialog";
import { intentLabel, position } from "./labels";
import type { Entry, Intent, Text } from "./types";

export function Journal({ t }: { t: Text }) {
  const { book, now } = useTracking();
  const { getTask, settings } = useTaskCenter();
  const [selected, setSelected] = useState<Entry>();
  const today = localResearchDate(now);
  if (!book.entries.length)
    return (
      <p className="border-t border-white/10 py-12 text-center text-sm text-zinc-400">
        {t(
          "在跟踪详情中记录决定。即使暂时不动，也可以写下理由，约个时间回看。",
          "Log a decision on a tracked stock to save your reasoning and schedule a review.",
        )}
      </p>
    );
  return (
    <section className="divide-y divide-white/10 border-y border-white/10">
      {book.entries.map((entry) => {
        const task = getTask(entry.taskId);
        const exists = task?.ticker === entry.ticker && task.reportVersions.some((v) => v.id === entry.version);
        const due = entry.due && entry.due <= today;
        return (
          <article className="grid gap-4 py-6 text-sm md:grid-cols-[160px_1fr_auto]" key={entry.id}>
            <div>
              <h2 className="text-base font-semibold">{entry.ticker}</h2>
              <div className="mt-1 text-xs text-zinc-400">
                {entry.created} · {entry.demo ? t("示例", "Demo") : position(entry, t)}
              </div>
            </div>
            <div className="min-w-0">
              <strong className="font-medium text-gold">{intentLabel(entry.intent, t)}</strong>
              {exists ? (
                <Link
                  href={reportHref(entry.taskId, entry.version)}
                  prefetch={false}
                  className="ml-4 text-xs text-zinc-300 hover:underline"
                >
                  {entry.asOf} · {t("当时评级", "Rating then")}{" "}
                  {localizedDecision(entry.rating, settings.systemLanguage) || "—"} ↗
                </Link>
              ) : (
                <span className="ml-4 text-xs text-zinc-400">{t("原始报告已移除", "Report unavailable")}</span>
              )}
              <p className="mt-2 whitespace-pre-wrap break-words leading-6 text-zinc-200">{entry.reason}</p>
              {entry.review && (
                <p className="mt-4 whitespace-pre-wrap break-words border-l border-white/20 pl-4 leading-6 text-zinc-300">
                  <span className="mb-1 block text-xs text-zinc-400">
                    {entry.review.date} · {t("复盘", "Review")} ·{" "}
                    {localizedDecision(entry.review.rating, settings.systemLanguage) || "—"}
                  </span>
                  {entry.review.note}
                </p>
              )}
            </div>
            {!entry.review && (
              <div className="flex items-center gap-3 md:flex-col md:items-end">
                <button className="vercel-button-secondary" onClick={() => setSelected(entry)}>
                  {due ? t("到期复盘", "Review now") : t("写复盘", "Add review")}
                </button>
                {entry.due && (
                  <span className={due ? "text-xs text-gold" : "text-xs text-zinc-400"}>{entry.due}</span>
                )}
              </div>
            )}
          </article>
        );
      })}
      {selected && <EntryDialog entry={selected} t={t} close={() => setSelected(undefined)} />}
    </section>
  );
}

export function EntryDialog({ entry, row: initialRow, t, close }: ModalProps & { entry?: Entry; row?: Row }) {
  const { getTask, settings } = useTaskCenter();
  const { now, save } = useTracking();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [row] = useState(initialRow);
  const [task] = useState(() => (entry ? getTask(entry.taskId) : row?.task));
  const [current] = useState(() =>
    entry && task && task.ticker === entry.ticker && (task.origin === "demo") === entry.demo
      ? versions(task)[0]
      : row?.current,
  );
  const today = localResearchDate(now);
  const choices: Intent[] = row?.plan.held
    ? ["hold", "add", "reduce", "sell", "verify"]
    : ["watch", "buy", "wait", "verify"];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const note = String(data.get("note") || "").trim();
    if (!note) {
      setError(true);
      return;
    }
    setBusy(true);
    const date = localResearchDate();
    const snapshot = { version: current?.id || "", rating: rating(current) };
    const ok = await save((book) => {
      if (entry)
        return {
          ...book,
          entries: book.entries.map((item) =>
            item.id === entry.id && !item.review ? { ...item, review: { date, note, ...snapshot } } : item,
          ),
        };
      if (!row || !current) return book;
      const { plan } = row;
      const record: Entry = {
        id: crypto.randomUUID(),
        taskId: plan.taskId,
        ticker: plan.ticker,
        demo: plan.demo,
        held: plan.held,
        weight: plan.weight,
        created: date,
        due: String(data.get("due") || ""),
        intent: data.get("intent") as Intent,
        reason: note,
        asOf: current.task.analysisDate,
        ...snapshot,
      };
      return { ...acknowledge(book, row), entries: [record, ...book.entries] };
    });
    if (ok) close();
    else setBusy(false);
  }
  const zh = settings.systemLanguage;
  return (
    <Dialog
      title={
        (entry?.ticker || row?.plan.ticker) +
        " · " +
        (entry ? t("决策复盘", "Review") : t("记录决定", "Log decision"))
      }
      t={t}
      close={close}
      busy={busy}
    >
      <form onSubmit={submit} className="space-y-5">
        {entry && (
          <div>
            <p className="text-xs text-zinc-400">
              {entry.created} · {intentLabel(entry.intent, t)} · {localizedDecision(entry.rating, zh) || "—"}
            </p>
            <p className="mt-2 whitespace-pre-wrap break-words">{entry.reason}</p>
          </div>
        )}
        {current && task ? (
          <Link className="block text-gold hover:underline" prefetch={false} href={reportHref(task.id, current.id)}>
            {current.task.analysisDate} · {localizedDecision(rating(current), zh) || t("无评级", "Unrated")} · v
            {current.versionNumber} ↗
          </Link>
        ) : (
          <p>{t("没有可对照的报告", "No report available")}</p>
        )}
        {entry && current?.id === entry.version && (
          <p className="text-zinc-400">{t("决定后还没有新报告", "No newer report since this decision")}</p>
        )}
        {!entry && (
          <label className="field-label block">
            {t("我的决定", "My intent")}
            <select className="field-input" name="intent" required defaultValue="">
              <option value="" disabled>
                {t("请选择", "Choose an action")}
              </option>
              {choices.map((k) => (
                <option key={k} value={k}>
                  {intentLabel(k, t)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field-label block">
          {entry
            ? t("哪些假设成立了？还有什么没验证？", "What held up? What still needs checking?")
            : t("理由或改变判断的条件", "Reason or conditions for changing your mind")}
          <textarea name="note" required maxLength={1500} className="field-input h-28 py-3 leading-6" />
        </label>
        {error && (
          <p className="text-rose-300" role="alert">
            {t("请填写内容", "Enter a note")}
          </p>
        )}
        {!entry && (
          <>
            <label className="field-label block">
              {t("复盘日期（选填）", "Review date (optional)")}
              <input type="date" className="field-input" name="due" min={today} defaultValue={shift(today, 7)} />
            </label>
            <p className="text-xs text-zinc-400">
              {t("只记录意向，不修改持仓，不执行交易", "Journal only. No position change or trade.")}
            </p>
          </>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={close} disabled={busy} className="vercel-button-secondary">
            {t("取消", "Cancel")}
          </button>
          <button disabled={busy} className="vercel-button">
            {entry ? t("保存复盘", "Save review") : t("保存到日志", "Save decision")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
