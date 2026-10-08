"use client";

import { useMemo, useState } from "react";
import type { AnalysisTask } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";
import { workspaceConclusion } from "./workspace-conclusion";

export type DecisionFilter = "all" | "buy" | "overweight" | "hold" | "underweight" | "sell" | "review" | "none";

const taskStatus = (task: AnalysisTask) => task.status;

export function useTaskFilters(tasks: AnalysisTask[], status: (task: AnalysisTask) => TaskDisplayStatus = taskStatus) {
  const [query, setQuery] = useState("");
  const [decisionFilter, setDecisionFilter] = useState<DecisionFilter>("all");
  const filterKey = JSON.stringify([query.trim().toLocaleLowerCase(), decisionFilter]);

  const filteredTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return tasks.filter((task) => {
      const matchesQuery = !normalizedQuery || [task.ticker, task.instrumentName, task.analysisDate]
        .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
      if (!matchesQuery) return false;
      if (decisionFilter === "all") return true;
      const decision = workspaceConclusion(task, status(task))?.decision.toLowerCase() ?? "";
      return decisionFilter === "none" ? !decision : decision === decisionFilter;
    });
  }, [decisionFilter, query, tasks, status]);

  return {
    query,
    setQuery,
    decisionFilter,
    setDecisionFilter,
    filteredTasks,
    filterKey,
  };
}
