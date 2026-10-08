"use client";

import { useEffect, useState } from "react";
import type { AnalysisTask } from "@/lib/types";

type RoleSelection = {
  taskId: string; createdAt: string; identity: unknown;
  pinned: string; following: boolean; drawerOpen: boolean;
};

export function useOfficeRoleSelection(task: AnalysisTask, identity: unknown) {
  const [selection, setSelection] = useState<RoleSelection>();
  useEffect(() => {
    setSelection(previous => previous?.taskId === task.id && previous.createdAt === task.createdAt && previous.identity === identity
      ? previous : { taskId: task.id, createdAt: task.createdAt, identity, pinned: "", following: true, drawerOpen: false });
  }, [task.id, task.createdAt, identity]);
  const current = selection?.taskId === task.id && selection.createdAt === task.createdAt && selection.identity === identity ? selection : undefined;
  const view = current ?? { taskId: task.id, createdAt: task.createdAt, identity, pinned: "", following: true, drawerOpen: false };
  return {
    ...view,
    select: (agent: string) => setSelection({ ...view, pinned: agent, following: false }),
    open: (agent: string) => setSelection({ ...view, pinned: agent, following: false, drawerOpen: true }),
    close: () => setSelection({ ...view, drawerOpen: false }),
    toggleFollowing: (agent: string) => setSelection({ ...view, pinned: agent, following: !view.following }),
  };
}
