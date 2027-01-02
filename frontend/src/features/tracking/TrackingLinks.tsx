"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, BookmarkCheck } from "lucide-react";
import { useTrackingOptional } from "./TrackingProvider";
import type { AnalysisTask, ReportVersion } from "@/lib/types";
import { language, reasons } from "./labels";
import { matches } from "./model";

export function TrackLink({ task, version, zh }: { task: AnalysisTask; version?: ReportVersion; zh: boolean }) {
  const tracking = useTrackingOptional();
  if (!tracking || !version || task.assetType !== "stock" || version.task.ticker !== task.ticker) return null;
  const tracked = tracking.rows.find((r) => matches(r.plan, task));
  const Icon = tracked ? BookmarkCheck : Bookmark;
  const params = new URLSearchParams(tracked ? { plan: tracked.plan.id } : { from: task.id, version: version.id });
  return (
    <Link href={`/tracking?${params}`} prefetch={false} className="vercel-button-secondary">
      <Icon className="size-4" aria-hidden="true" />
      {tracked && tracked.plan.taskId !== task.id
        ? zh
          ? "查看已有跟踪"
          : "View existing plan"
        : tracked
          ? zh
            ? "查看跟踪"
            : "View tracking"
          : zh
            ? "持续跟踪"
            : "Track stock"}
    </Link>
  );
}

export function TrackingSummary({ zh, canTrack = false }: { zh: boolean; canTrack?: boolean }) {
  const tracking = useTrackingOptional();
  if (!tracking) return null;
  if (tracking.phase === "error")
    return (
      <Link href="/tracking" className="block text-sm text-gold">
        {zh ? "跟踪数据需要重新载入" : "Reload tracking data"}
      </Link>
    );
  const { rows } = tracking;
  const t = language(zh);
  if (!rows.length)
    return canTrack && tracking.phase === "ready" ? (
      <Link
        href="/tracking"
        prefetch={false}
        className="flex items-center gap-3 border-y border-white/10 py-4 text-[13px] text-zinc-400 hover:text-white"
      >
        <Bookmark className="size-4 shrink-0 text-gold" aria-hidden="true" />
        <span>
          {t(
            "从已有研究中选择股票，定期回看评级和关注点。",
            "Follow stocks from your saved reports and schedule reviews.",
          )}
        </span>
        <span className="ml-auto inline-flex shrink-0 items-center gap-2 text-gold">
          {t("添加跟踪", "Track stock")} <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    ) : null;
  const pending = rows.filter((r) => r.pending).sort((a, b) => Number(b.plan.held) - Number(a.plan.held));
  const list = pending.length ? pending : rows;
  return (
    <section
      aria-label={t("跟踪动态", "Watchlist updates")}
      className="flex flex-wrap items-center gap-x-5 gap-y-1 border-y border-white/10 py-2 text-[13px] tabular-nums text-zinc-400"
    >
      <Link
        href="/tracking"
        prefetch={false}
        className="inline-flex min-h-9 items-center gap-2 font-medium text-white hover:text-gold"
      >
        <Bookmark className="size-4 text-gold" aria-hidden="true" />
        {t(`跟踪 ${rows.length} 只`, `Tracking ${rows.length}`)}
        <span className={pending.length ? "text-gold" : "text-zinc-400"}>
          {pending.length
            ? t(`${pending.length} 只待看`, `${pending.length} pending`)
            : t("暂无待看", "All caught up")}
        </span>
      </Link>
      <div className="order-last flex min-w-0 w-full items-center gap-5 md:order-none md:flex-1">
        {list.slice(0, 3).map((r, i) => (
          <Link
            key={r.plan.id}
            prefetch={false}
            href={`/tracking?${new URLSearchParams({ plan: r.plan.id })}`}
            className={`min-w-0 truncate py-2 hover:text-gold ${i === 2 ? "hidden lg:block" : ""}`}
          >
            <span className="font-medium text-zinc-200">{r.plan.ticker}</span>{" "}
            {reasons(r, t)[0] || (r.plan.paused ? t("已暂停", "Paused") : r.plan.name)}
          </Link>
        ))}
      </div>
      <Link
        href="/tracking"
        prefetch={false}
        className="ml-auto inline-flex min-h-9 items-center gap-2 text-gold hover:underline"
      >
        {t("查看全部", "View all")}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
