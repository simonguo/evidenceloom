"use client";

import { NumericReviewPanel } from "@/features/numeric-review/components/NumericReviewPanel";
import type { SavedReportToolsProps } from "../saved-report-tools-types";

export function SavedReportNumericTools({ task, version, language, onNumericReviews, beginReview }: SavedReportToolsProps) {
  const captureReview = beginReview ? () => beginReview(task, version.id) : undefined;
  return <section id="selected-report-review" aria-label={language === "zh" ? "所选版本的数值审阅" : "Numeric review for the selected version"} className="space-y-3">
    <NumericReviewPanel key={`numeric:${version.id}`} taskId={task.id} version={version} language={language} onSave={onNumericReviews} beginReview={captureReview} />
  </section>;
}
