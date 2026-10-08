"use client";

import { ReportVersionComparison } from "./ReportVersionComparison";
import type { SavedReportToolsProps } from "../saved-report-tools-types";

export function SavedReportComparisonTools({ task, version, language }: SavedReportToolsProps) {
  return <section id="selected-report-comparison">
    <ReportVersionComparison taskId={task.id} reportVersions={task.reportVersions} selectedVersionId={version.id} language={language} initiallyOpen />
  </section>;
}
