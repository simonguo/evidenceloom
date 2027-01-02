import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { useTaskCenter } from "@/components/task-center/context";
import { localizedDecision } from "@/components/task-center/utils";
import { matchesInstrument } from "@/components/task-center/task-list/research-workspace";
import { useTracking } from "./TrackingProvider";
import { matches, rating, versions } from "./model";
import type { Source, Text } from "./types";

export function Sources({
  t,
  select,
  empty = false,
}: {
  t: Text;
  empty?: boolean;
  select: (source: Source) => void;
}) {
  const { sortedTasks, settings, createDemoTask } = useTaskCenter();
  const { book } = useTracking();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const available = useMemo(
    () =>
      sortedTasks.flatMap((task) => {
        if (book.plans.some((p) => matches(p, task))) return [];
        const version = versions(task)[0];
        return version ? [{ task, version }] : [];
      }),
    [sortedTasks, book.plans],
  );
  const results = available.filter(({ task }) => matchesInstrument(task, query.trim().toLowerCase()));
  const hasDemo = sortedTasks.some((task) => task.origin === "demo");
  return (
    <div>
      {available.length > 5 && (
        <label className="mb-3 flex h-10 items-center gap-3 rounded-lg border border-white/10 px-3">
          <Search className="size-4 text-zinc-400" />
          <input
            aria-label={t("查找股票", "Find a stock")}
            placeholder={t("名称或代码", "Name or ticker")}
            type="search"
            className="h-full flex-1 bg-transparent"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      <div className="max-h-[48dvh] divide-y divide-white/10 overflow-y-auto">
        {results.map(({ task, version }) => (
          <button
            key={task.id}
            onClick={() => select({ task, version })}
            className="flex w-full items-center justify-between gap-4 rounded px-2 py-4 text-left text-sm hover:bg-white/[.035] focus-visible:-outline-offset-2"
          >
            <span className="min-w-0">
              <strong className="font-medium">{task.ticker}</strong>{" "}
              <span className="ml-1 text-zinc-400">
                {task.origin === "demo" ? t("虚构示例", "Fictional example") : version.task.instrumentName}
              </span>
              <span className="mt-1 block text-xs text-zinc-400">
                {version.task.analysisDate} · v{version.versionNumber} ·{" "}
                {localizedDecision(rating(version), settings.systemLanguage) || "—"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[13px] text-gold">
              <Plus className="size-4" />
              {t("跟踪", "Track")}
            </span>
          </button>
        ))}
      </div>
      {!empty && results.length === 0 && (
        <p className="py-4 text-sm leading-6 text-zinc-400">
          {available.length
            ? t("没有匹配的股票", "No matches")
            : t(
                "还没有可添加的股票报告。完成一次研究后，就可以从报告中开始跟踪。",
                "No other stock reports available. Complete research to start tracking a stock.",
              )}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
        <Link href="/tasks/new" prefetch={false} className={empty ? "vercel-button" : "vercel-button-secondary"}>
          {t("新建研究", "New research")}
        </Link>
        {!hasDemo && !available.length && (
          <button
            disabled={busy}
            className="min-h-9 text-gold hover:underline"
            onClick={async () => {
              setBusy(true);
              try {
                const task = await createDemoTask();
                const version = task && versions(task)[0];
                if (task && version) select({ task, version });
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("用虚构示例体验", "Use a fictional example")}
          </button>
        )}
      </div>
    </div>
  );
}
