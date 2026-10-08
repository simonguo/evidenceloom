"use client";

import { useEffect, useState } from "react";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";

/** Follow roles within the chosen research without replacing what the user is reading. */
export function useOfficeTask(tasks: AnalysisTask[], hydrated: boolean, displayStatus?: (task: AnalysisTask) => TaskDisplayStatus) {
  const [selection, setSelection] = useState<{ id: string; createdAt: string }>();
  const state = (task: AnalysisTask) => displayStatus?.(task) ?? task.status;
  const task = tasks.find(item => item.id === selection?.id && item.createdAt === selection.createdAt)
    ?? tasks.find(item => ["running", "starting", "stopping"].includes(state(item)))
    ?? tasks.find(item => ["result_pending", "cleanup_failed"].includes(state(item)))
    ?? tasks[0];
  useEffect(() => {
    if (hydrated && task && (selection?.id !== task.id || selection.createdAt !== task.createdAt)) {
      setSelection({ id: task.id, createdAt: task.createdAt });
    }
  }, [hydrated, task, selection]);
  return { task, select: (id: string) => {
    const next = tasks.find(item => item.id === id);
    if (next) setSelection({ id: next.id, createdAt: next.createdAt });
  } };
}
