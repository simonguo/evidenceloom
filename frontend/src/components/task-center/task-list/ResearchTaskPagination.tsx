import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import type { SystemLanguage } from "@/lib/types";

export function ResearchTaskPagination({ page, pageCount, pageSize, total, language, position, onPageChange }: {
  page: number; pageCount: number; pageSize: number; total: number; language: SystemLanguage;
  position: "top" | "bottom"; onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  const t = createTranslator(language);
  const controls = [
    { key: "taskFirstPage", icon: ChevronsLeft, target: 0, disabled: page === 0 },
    { key: "taskPreviousPage", icon: ChevronLeft, target: page - 1, disabled: page === 0 },
    { key: "taskNextPage", icon: ChevronRight, target: page + 1, disabled: page === pageCount - 1 },
    { key: "taskLastPage", icon: ChevronsRight, target: pageCount - 1, disabled: page === pageCount - 1 },
  ] as const;
  return <nav aria-label={t(position === "top" ? "taskPaginationTop" : "taskPaginationBottom")}
    className="flex flex-wrap items-center justify-between gap-3 border-y border-zinc-800 px-5 py-3 text-xs text-zinc-400">
    <span>{t("taskPageRange", { start: page * pageSize + 1, end: Math.min((page + 1) * pageSize, total), total })}</span>
    <div className="flex items-center gap-2">
      <span role={position === "top" ? "status" : undefined} aria-atomic={position === "top" ? true : undefined} className="mr-1 tabular-nums">{t("taskPageNumber", { page: page + 1, pages: pageCount })}</span>
      {controls.map(({ key, icon: Icon, target, disabled }) => <button key={key} type="button" aria-label={t(key)} title={t(key)} disabled={disabled} onClick={() => onPageChange(target)}
        className="inline-flex size-8 items-center justify-center rounded-md border border-zinc-700 text-zinc-300 transition hover:border-sky-700 hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:cursor-default disabled:opacity-30">
        <Icon className="size-4" aria-hidden="true" />
      </button>)}
    </div>
  </nav>;
}
