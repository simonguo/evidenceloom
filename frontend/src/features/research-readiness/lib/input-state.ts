import type { ReportVersion } from "@/lib/types";

export function inputState(report: Pick<ReportVersion, "readinessValidation" | "researchReadiness" | "evidenceValidation">): keyof typeof inputLabels {
  if (report.readinessValidation || report.evidenceValidation) return "invalid";
  if (!report.researchReadiness) return "unknown";
  if (report.researchReadiness.status === "insufficient_evidence") return "insufficient";
  if (!report.researchReadiness.recommendation_allowed || report.researchReadiness.status !== "ready") return "review";
  return "ready";
}

export const inputLabels = {
  invalid: ["输入校验异常", "Input validation failed"],
  unknown: ["未记录输入检查", "No input checks recorded"],
  insufficient: ["证据不足", "Insufficient evidence"],
  review: ["输入待复核", "Inputs need review"],
  ready: ["必需输入已满足", "Required inputs present"],
} as const;
