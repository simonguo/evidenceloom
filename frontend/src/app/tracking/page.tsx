"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ExampleChart } from "@/components/task-center/task-list/ExampleChart";
import { Plus } from "lucide-react";
import { useTaskCenter } from "@/components/task-center/context";
import { useTracking } from "@/features/tracking/TrackingProvider";
import { matches, versions } from "@/features/tracking/model";
import { language } from "@/features/tracking/labels";
import { Dialog } from "@/features/tracking/Dialog";
import { PlanDialog } from "@/features/tracking/PlanDialog";
import { Journal } from "@/features/tracking/Journal";
import { Exposure } from "@/features/tracking/Exposure";
import { Sources } from "@/features/tracking/Sources";
import { Watchlist, Brief } from "@/features/tracking/Watchlist";
import type { Plan, Source } from "@/features/tracking/types";

export default function TrackingPage() {
  return (
    <Suspense fallback={null}>
      <Tracking />
    </Suspense>
  );
}

type OpenDialog = "pick" | "brief" | { source: Source } | { plan: Plan };
function Tracking() {
  const params = useSearchParams();
  const { settings, getTask, hydrated, taskCreationState, tasks } = useTaskCenter();
  const { rows, phase, now, reload, checking, book } = useTracking();
  const router = useRouter();
  const zh = settings.systemLanguage === "zh";
  const t = language(zh);
  const [view, setView] = useState("stocks");
  const [dialog, setDialog] = useState<OpenDialog>();
  const [picked, setPicked] = useState("");
  const [revision, setRevision] = useState(0);
  const from = params.get("from");
  const source = from ? getTask(from) : undefined;
  const version = source && versions(source).find((v) => v.id === params.get("version"));
  const tracked = source && book.plans.find((p) => matches(p, source));
  const modal = dialog ?? (source && version && !tracked ? { source: { task: source, version } } : undefined);
  const close = () => {
    setDialog(undefined);
    if (from) router.replace("/tracking", { scroll: false });
  };
  function select(id: string) {
    setPicked(id);
    setRevision((v) => v + 1);
    setView("stocks");
    close();
  }
  if (phase === "loading" || !hydrated)
    return (
      <div aria-busy="true" className="min-h-64 py-8 text-zinc-400">
        {t("正在读取跟踪记录…", "Loading watchlist…")}
      </div>
    );
  if (phase === "error")
    return (
      <div className="surface space-y-4 p-6">
        <p role="alert">
          {t(
            "无法确认本地跟踪记录，请重新载入后再操作。",
            "Unable to verify local tracking data. Reload before editing.",
          )}
        </p>
        <button className="vercel-button-secondary" onClick={reload}>
          {t("重新载入", "Reload")}
        </button>
      </div>
    );
  const pending = rows.filter((r) => r.pending).length;
  const date = now.toLocaleDateString(zh ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
  const add = (source: Source) => setDialog({ source });
  return (
    <div className="space-y-4 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-5">
          <h1 className="text-[28px] font-semibold tracking-tight">{t("跟踪中心", "Watchlist")}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-zinc-400">
            <span>{date}</span>
            {!!rows.length && (
              <span className="border-l border-white/15 pl-3">
                {t(`${rows.length} 只股票，${pending} 只待看`, `${rows.length} tracked · ${pending} pending`)}
              </span>
            )}
            {checking && (
              <span role="status" className="text-gold">
                {t("正在检查行情", "Checking")} {rows.find((r) => r.plan.id === checking)?.plan.ticker}
              </span>
            )}
          </p>
        </div>
        {!!rows.length && (
          <div className="flex items-center gap-3">
            <button className="vercel-button-secondary min-h-10" onClick={() => setDialog("brief")}>
              {t("查看简报", "Read brief")}
            </button>
            <button
              className="vercel-button min-h-10"
              disabled={taskCreationState !== "ready"}
              onClick={() => setDialog("pick")}
            >
              <Plus className="size-4" />
              {t("添加跟踪", "Track stock")}
            </button>
          </div>
        )}
      </div>
      <nav aria-label={t("跟踪视图", "Watchlist views")} className="flex gap-7 border-b border-white/10 text-sm">
        {(
          [
            ["stocks", t("我的跟踪", "Stocks")],
            ["risk", t("组合风险", "Exposure")],
            ["journal", t("决策日志", "Journal")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className="-mb-px h-11 border-b-2 border-transparent text-zinc-400 hover:text-white aria-pressed:border-gold aria-pressed:text-gold"
          >
            {label}
          </button>
        ))}
      </nav>
      {from && !version && (
        <p role="alert" className="text-sm text-amber-200">
          {t("所选报告无法用于跟踪", "The selected report is unavailable for tracking")}
        </p>
      )}
      {view === "risk" ? (
        <Exposure t={t} onPick={select} />
      ) : view === "journal" ? (
        <Journal t={t} />
      ) : rows.length ? (
        <Watchlist
          key={revision}
          t={t}
          selected={picked || params.get("plan") || tracked?.id || ""}
          select={setPicked}
          edit={(r) => setDialog({ plan: r.plan })}
          journal={() => setView("journal")}
          risk={() => setView("risk")}
        />
      ) : (
        <div className="surface grid items-center overflow-hidden md:grid-cols-[1fr_1.15fr]">
          <div className="space-y-5 p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-medium">{t("从一份研究报告开始", "Start with a report")}</h2>
              <p className="mt-3 max-w-sm text-sm leading-7 text-zinc-400">
                {t(
                  "选择一只研究过的股票，写下关注点，约定下次回看的时间。报告更新和到期提醒会汇总到这里。",
                  "Choose a researched stock, note what matters and set a review schedule. New reports and reminders appear here.",
                )}
              </p>
            </div>
            {!tasks.some((t) => t.assetType === "stock" && t.reportVersions.length) && (
              <Sources t={t} select={add} empty />
            )}
          </div>
          <div className="border-t border-white/10 md:border-l md:border-t-0">
            {tasks.some((t) => t.assetType === "stock" && t.reportVersions.length) ? (
              <div className="p-6">
                <Sources t={t} select={add} />
              </div>
            ) : (
              <ExampleChart language={settings.systemLanguage} />
            )}
          </div>
        </div>
      )}
      {view === "stocks" && !!rows.length && (
        <p className="text-xs leading-5 text-zinc-400">
          {t(
            "简报在客户端内更新。关闭期间暂停检查，重新打开后补查。研究评级以标注日期的报告为准。",
            "In-app checks resume on launch. Ratings refer to the dated reports.",
          )}
        </p>
      )}
      {modal === "brief" ? (
        <Brief t={t} close={close} pick={select} />
      ) : modal === "pick" ? (
        <Dialog t={t} title={t("选择研究报告", "Choose a report")} close={close}>
          <Sources t={t} select={add} />
        </Dialog>
      ) : (
        modal && <PlanDialog {...modal} close={close} done={select} t={t} />
      )}
    </div>
  );
}
