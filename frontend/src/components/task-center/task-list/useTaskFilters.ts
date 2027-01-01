"use client";

import { useMemo, useState } from "react";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { matchesInstrument } from "./research-workspace";
import { workspaceConclusion } from "./workspace-conclusion";

export type DecisionFilter = "all" | "buy" | "overweight" | "hold" | "underweight" | "sell" | "review" | "none";
export type StatusFilter = "all" | TaskDisplayStatus;

const taskStatus = (task: AnalysisTask) => task.status;

export function useTaskFilters(tasks: AnalysisTask[], status: (task: AnalysisTask) => TaskDisplayStatus = taskStatus) {
  const [query, setQuery] = useState("");
  const [decisionFilter, setDecisionFilter] = useState<DecisionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const normalized = query.trim().toLowerCase();
  const filterKey = JSON.stringify([normalized, decisionFilter, statusFilter]);

  const filteredTasks = useMemo(() => {
    if (!normalized && decisionFilter === "all" && statusFilter === "all") return tasks;
    return tasks.filter((task) => {
      if (!matchesInstrument(task, normalized)) return false;
      if (decisionFilter === "all" && statusFilter === "all") return true;
      const current = status(task);
      if (statusFilter !== "all" && current !== statusFilter) return false;
      if (decisionFilter === "all") return true;
      const decision = workspaceConclusion(task, current)?.decision.toLowerCase() ?? "";
      return decisionFilter === "none" ? !decision : decision === decisionFilter;
    });
  }, [decisionFilter, normalized, statusFilter, tasks, status]);

  function reset() {
    setQuery("");
    setStatusFilter("all");
    setDecisionFilter("all");
  }

  return { query, setQuery, decisionFilter, setDecisionFilter, statusFilter, setStatusFilter, filteredTasks, filterKey, reset };
}
