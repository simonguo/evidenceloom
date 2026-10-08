import type { AnalysisTask } from "@/lib/types";

export function sortQueuedTasks(tasks: AnalysisTask[], plan: QueueOrderPlan = []) {
  const planned = new Map(plan.map((entry) => [entry.id, entry]));
  const order = (task: AnalysisTask) => {
    const entry = planned.get(task.id);
    return entry && sameQueueEntry(task, entry) ? entry.order : task.queueOrder ?? Number.MAX_SAFE_INTEGER;
  };
  return tasks
    .filter((task) => task.status === "queued")
    .sort((a, b) => {
      const orderA = order(a);
      const orderB = order(b);
      if (orderA !== orderB) return orderA - orderB;
      const queuedAtDifference = Date.parse(a.queuedAt || a.createdAt) - Date.parse(b.queuedAt || b.createdAt);
      if (queuedAtDifference !== 0) return queuedAtDifference;
      return a.id.localeCompare(b.id);
    });
}

export function queuePositionMap(tasks: AnalysisTask[]) {
  return new Map(sortQueuedTasks(tasks).map((task, index) => [task.id, index + 1]));
}

export function highestQueueOrder(tasks: AnalysisTask[]) {
  return tasks.reduce((highest, task) => Math.max(highest, task.queueOrder ?? 0), 0);
}

export type QueueOrderPlan = (Pick<AnalysisTask, "id" | "createdAt" | "queuedAt"> & { order: number })[];

export function planQueueOrder(tasks: AnalysisTask[]): QueueOrderPlan {
  return tasks.map(({ id, createdAt, queuedAt }, index) => ({ id, createdAt, queuedAt, order: index + 1 }));
}

function sameQueueEntry(task: AnalysisTask, entry: QueueOrderPlan[number]) {
  return task.createdAt === entry.createdAt && task.queuedAt === entry.queuedAt;
}

export function hasPendingQueueOrder(tasks: AnalysisTask[], plan: QueueOrderPlan) {
  if (!plan.length) return false;
  const currentById = new Map(tasks.map((task) => [task.id, task]));
  return plan.some((entry) => {
    const current = currentById.get(entry.id);
    // Cancelled/deleted tasks and a subsequent queue entry no longer belong to
    // this batch. New entries receive positions after the captured batch.
    return current?.status === "queued" && sameQueueEntry(current, entry) && current.queueOrder !== entry.order;
  });
}
