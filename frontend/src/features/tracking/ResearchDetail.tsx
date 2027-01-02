import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Check, Settings2 } from "lucide-react";
import { useTaskCenter } from "@/components/task-center/context";
import { localizedDecision, reportHref, taskDetailHref } from "@/components/task-center/utils";
import { inputLabels } from "@/features/research-readiness/lib/input-state";
import { createTranslator } from "@/lib/i18n";
import { useTracking } from "./TrackingProvider";
import { acknowledge, focusLabel, rating, revisePlan, upsert, type Row } from "./model";
import { marketName, paceName, position, price, reasons } from "./labels";
import { Dialog } from "./Dialog";
import { EntryDialog } from "./Journal";
import { PriceHistory } from "./PriceHistory";
import type { Text } from "./types";

function excerpt(raw: string | undefined | null) {
  return raw
    ?.slice(0, 2400)
    .replace(/\[E:ev-[a-f0-9]{32}\]/g, "")
    .replace(/[*_#`]/g, "")
    .trim()
    .split(/\n+/)
    .filter((line) => line.trim().length > 9)
    .slice(0, 3)
    .join(" ")
    .slice(0, 600);
}

export function ResearchDetail({
  row,
  t,
  edit,
  journal,
  risk,
}: {
  row: Row;
  t: Text;
  edit: () => void;
  journal: () => void;
  risk: () => void;
}) {
  const router = useRouter();
  const { settings, queueTask, getTaskDisplayStatus, taskCreationState } = useTaskCenter();
  const { checking, refresh, save, desktop } = useTracking();
  const [dialog, setDialog] = useState<"entry" | "run">();
  const { plan, task, current, previous, clock } = row;
  const lang = settings.systemLanguage;
  const status = task && getTaskDisplayStatus(task);
  const canRun = status && ["idle", "completed", "error", "stopped"].includes(status);
  const reason = reasons(row, t).filter(
    (label) =>
      ![t("资料待核实", "Check inputs"), t("行业仓位达限", "Sector limit"), t("复盘到期", "Review due")].includes(
        label,
      ),
  );
  const quote = plan.quote;
  const record = [current, previous, row.baseline].filter((v, i, a) => !!v && a.indexOf(v) === i);
  return (
    <article className="min-w-0 px-5 py-5 text-sm sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-all text-xl font-semibold text-white">
            {plan.ticker} <span className="ml-1 text-base font-normal text-zinc-300">{plan.name}</span>
          </h2>
          <p className="mt-1 text-xs leading-5 text-zinc-400">
            {plan.demo && t("虚构示例 · ", "Fictional · ")}
            {position(plan, t)}
            {plan.sector && ` · ${plan.sector}`}
          </p>
        </div>
        <button
          className="inline-flex h-8 items-center gap-2 text-[13px] text-zinc-400 hover:text-white"
          onClick={edit}
        >
          <Settings2 className="size-4" />
          {t("跟踪设置", "Edit plan")}
        </button>
      </div>
      {plan.quotes && (
        <PriceHistory
          plan={plan}
          checking={checking === plan.id}
          disabled={!!checking || !desktop || plan.paused || !task}
          refresh={() => void refresh(row)}
          t={t}
        />
      )}
      <section className="space-y-2 border-b border-white/10 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-medium text-gold">{focusLabel(row, t)}</h3>
          {row.unread && (
            <button
              onClick={() => void save((book) => acknowledge(book, row))}
              className="inline-flex min-h-8 items-center gap-1 text-[13px] text-zinc-300 hover:text-white"
            >
              <Check className="size-4" />
              {t("标为已阅", "Mark read")}
            </button>
          )}
        </div>
        {reason.length > 0 && <p className="text-[13px] text-zinc-300">{reason.join(" · ")}</p>}
        {!!row.reminders && (
          <button className="min-h-8 text-gold hover:underline" onClick={journal}>
            {t("去复盘", "Review in journal")} ↗
          </button>
        )}
        {row.concentrated && (
          <button onClick={risk} className="block min-h-8 text-left text-amber-200 hover:underline">
            {plan.sector} · {row.weight}% {t("已达行业上限", "at sector limit")} ↗
          </button>
        )}
        {!current && (
          <p className="text-zinc-400">
            {t(
              "关联的研究已移除或无法识别，行情检查已停止。可从设置中停止跟踪并重新关联报告。",
              "The linked research is unavailable. Price checks stopped. Remove the plan and track another report.",
            )}
          </p>
        )}
        {current && !plan.demo && (
          <p className="text-xs leading-5 text-zinc-400">
            {row.stale ? t("原评级仅供历史参考。", "Historical rating only. ") : ""}
            {current.identityValidation
              ? t("标的校验失败", "Identity check failed")
              : current.numericValidation
                ? t("数字校验异常", "Numeric validation failed")
                : inputLabels[row.inputs][lang === "zh" ? 0 : 1]}
            {quote?.points.length && quote.points.at(-1)!.date > current.task.analysisDate
              ? t(" · 收盘价晚于报告日期", " · Prices are newer than the report")
              : ""}
          </p>
        )}
        {plan.note && (
          <p className="whitespace-pre-wrap break-words pt-2 leading-6 text-zinc-200">
            <span className="mr-2 text-zinc-400">{t("我的关注点", "My thesis")}</span>
            {plan.note}
          </p>
        )}
      </section>
      {current && (
        <section className="space-y-3 border-b border-white/10 py-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-white">{t("研究记录", "Research history")}</h3>
            <Link
              href={taskDetailHref(plan.taskId)}
              prefetch={false}
              className="inline-flex min-h-8 items-center gap-1 text-[13px] text-zinc-400 hover:text-gold"
            >
              {t("工作台任务", "Workspace task")}
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
          {record.map(
            (v) =>
              v && (
                <Link
                  href={reportHref(plan.taskId, v.id)}
                  prefetch={false}
                  key={v.id}
                  className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] tabular-nums text-zinc-400 hover:text-gold"
                >
                  <time className="whitespace-nowrap">{v.task.analysisDate}</time>
                  <span>v{v.versionNumber}</span>
                  {v.id === plan.baseline && <span className="text-xs">{t("跟踪起点", "Baseline")}</span>}
                  <span className="ml-auto text-zinc-100">
                    {localizedDecision(rating(v), lang) || t("无评级", "Unrated")}
                  </span>
                  <ArrowUpRight className="size-4" />
                </Link>
              ),
          )}
          {row.scopeChange && (
            <p className="text-xs leading-5 text-amber-200">
              {t("两次研究配置不同，不计为调级", "Research settings differ. No rating change inferred.")}
            </p>
          )}
          {excerpt(current.reportSections.final_trade_decision) && (
            <div className="border-l border-white/20 pl-4">
              <p className="mb-1 text-xs text-zinc-400">
                {t("报告摘录", "Excerpt")} · v{current.versionNumber}
              </p>
              <p className="line-clamp-2 break-words text-[13px] leading-6 text-zinc-300">
                {excerpt(current.reportSections.final_trade_decision)}
              </p>
              <Link
                className="mt-2 inline-flex min-h-7 items-center text-[13px] text-gold hover:underline"
                prefetch={false}
                href={reportHref(plan.taskId, current.id)}
              >
                {t("查看完整依据", "Open report")} ↗
              </Link>
            </div>
          )}
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs text-zinc-400">
        <span>
          {plan.paused
            ? t("已暂停", "Paused")
            : clock.nextSlot
              ? `${t("下次简报", "Next brief")} · ${clock.nextSlot} ${clock.time} ${marketName(plan.market, t)}`
              : paceName(plan.frequency, t)}
          {plan.level !== null && ` · ${plan.direction === "above" ? "↑" : "↓"} ${price(plan.level)}`}
        </span>
        <button
          className="min-h-8 hover:text-white"
          onClick={() =>
            void save((book) => {
              const p = book.plans.find((item) => item.id === plan.id);
              return p ? upsert(book, revisePlan(p, { ...p, paused: !p.paused }, new Date())) : book;
            })
          }
        >
          {plan.paused ? t("恢复跟踪", "Resume") : t("暂停跟踪", "Pause")}
        </button>
      </div>
      {task && (
        <div className="flex flex-wrap items-center gap-3">
          <button className="vercel-button-secondary" onClick={() => setDialog("entry")}>
            {t("记录决定", "Log decision")}
          </button>
          {!plan.demo &&
            (canRun ? (
              <button
                className="vercel-button-secondary"
                disabled={taskCreationState !== "ready"}
                onClick={() => setDialog("run")}
              >
                {t("重新分析", "Run research")}
              </button>
            ) : (
              <Link href={taskDetailHref(task.id)} className="text-gold">
                {status && createTranslator(lang)(status)} ↗
              </Link>
            ))}
        </div>
      )}
      {dialog === "entry" && <EntryDialog row={row} t={t} close={() => setDialog(undefined)} />}
      {dialog === "run" && task && (
        <Dialog title={t("重新分析", "Run research")} close={() => setDialog(undefined)} t={t}>
          <p className="leading-6">
            {task.ticker} ·{" "}
            {t(
              "加入工作台队列，使用当前模型配置和原研究范围重新分析，可能产生服务费用。完成后保存为新版本。",
              "Adds this task to the workspace queue with your current models and original scope. Provider charges may apply. Saves a new version on completion.",
            )}
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button className="vercel-button-secondary" onClick={() => setDialog(undefined)}>
              {t("取消", "Cancel")}
            </button>
            <button
              className="vercel-button"
              disabled={!canRun || taskCreationState !== "ready"}
              onClick={() => {
                const queued = queueTask(task.id, task, "latest");
                setDialog(undefined);
                if (queued) router.push(taskDetailHref(task.id));
              }}
            >
              {t("确认加入队列", "Confirm and queue")}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
