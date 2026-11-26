"use client";

import { useEffect, useState } from "react";
import type { AnalysisTask } from "@/lib/types";

type RoleSelection = {
  taskId: string; createdAt: string; identity: unknown; agent: string;
};

export function useOfficeRoleSelection({ id: taskId, createdAt }: AnalysisTask, identity: unknown) {
  const [selection, setSelection] = useState<RoleSelection | null>(null);
  useEffect(() => {
    setSelection(previous => previous?.taskId === taskId && previous.createdAt === createdAt && previous.identity === identity ? previous : null);
  }, [taskId, createdAt, identity]);
  const current = selection?.taskId === taskId && selection.createdAt === createdAt && selection.identity === identity ? selection : null;
  return {
    agent: current?.agent,
    open: (agent: string) => setSelection({ taskId, createdAt, identity, agent }),
    close: () => setSelection(null),
  };
}
