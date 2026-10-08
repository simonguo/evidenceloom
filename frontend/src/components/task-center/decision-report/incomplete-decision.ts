import type { SystemLanguage } from "@/lib/types";
import type { TaskDisplayStatus } from "../queue/task-display-status";

const messages: Record<TaskDisplayStatus, { zh: [string, string]; en: [string, string] }> = {
  idle: {
    zh: ["尚未开始分析", "加入队列后开始研究，完成后在这里查看结论。"],
    en: ["Analysis not started", "Add this task to the queue to begin research. The conclusion will appear here when ready."],
  },
  queued: {
    zh: ["等待分析", "任务已加入队列，尚未开始本次研究。"],
    en: ["Waiting to start", "This task is queued. Research for this run has not started yet."],
  },
  starting: {
    zh: ["正在启动分析", "分析启动后，可在研究过程中查看各角色的进展。"],
    en: ["Starting analysis", "Once analysis starts, follow each role's progress in Research."],
  },
  running: {
    zh: ["分析进行中", "完成后将在这里展示结论与决策理由。"],
    en: ["Analysis in progress", "The conclusion and reasoning will appear here when the analysis finishes."],
  },
  stopping: {
    zh: ["正在停止分析", "正在确认本次分析已结束，已有研究仍可查看。"],
    en: ["Stopping analysis", "Waiting for this run to stop. Available research can still be viewed."],
  },
  result_pending: {
    zh: ["分析结果待确认", "本次结果尚未确认，请使用页面顶部的“重试确认结果”。"],
    en: ["Analysis result unconfirmed", "This run's result is not confirmed. Use “Retry result confirmation” at the top of the page."],
  },
  cleanup_failed: {
    zh: ["结束状态待确认", "尚未确认本次分析已结束，请使用页面顶部的“重试结束分析”。"],
    en: ["Stop status unconfirmed", "This run is not confirmed to have stopped. Use “Retry stopping” at the top of the page."],
  },
  stopped: {
    zh: ["本次分析已停止", "本次未形成完整结论，可查看停止前的研究。"],
    en: ["This analysis stopped", "There is no complete conclusion for this run. Research produced before it stopped is available."],
  },
  error: {
    zh: ["本次分析未完成", "可在研究过程中查看进展和错误信息。"],
    en: ["This analysis did not finish", "Review progress and error details in Research."],
  },
  completed: {
    zh: ["未保存最终结论", "本次运行已结束，但没有保存最终结论正文。可查看已有研究。"],
    en: ["No final conclusion saved", "This run ended without saved final conclusion text. Available research can still be viewed."],
  },
};

export function incompleteDecision(status: TaskDisplayStatus, language: SystemLanguage) {
  const [title, description] = messages[status][language];
  return { title, description, busy: status === "starting" || status === "running" || status === "stopping" };
}
