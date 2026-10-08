"use client";

import { useState } from "react";
import type { AnalysisTask } from "@/lib/types";

export const TASK_PAGE_SIZE = 20;

export function useTaskPagination(tasks: AnalysisTask[], filterKey: string) {
  const [selection, setSelection] = useState({ filterKey, page: 0 });
  const pageCount = Math.max(1, Math.ceil(tasks.length / TASK_PAGE_SIZE));
  const page = selection.filterKey === filterKey ? Math.min(selection.page, pageCount - 1) : 0;
  if (selection.filterKey !== filterKey || selection.page !== page) setSelection({ filterKey, page });
  return {
    page, pageCount, pageSize: TASK_PAGE_SIZE,
    visibleTasks: tasks.slice(page * TASK_PAGE_SIZE, (page + 1) * TASK_PAGE_SIZE),
    setPage: (next: number) => {
      if (Number.isInteger(next) && next >= 0 && next < pageCount) setSelection({ filterKey, page: next });
    },
  };
}
