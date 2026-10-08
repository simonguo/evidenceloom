import type { ReportVersion, SystemLanguage, TaskOrigin } from "@/lib/types";
import { reportExportFilename } from "./filename";
import type { ExportFormat } from "../types";
import { verifiedIdentityExport } from "@/features/source-identity/lib/export";
import { buildReportDocument } from "./report-document";
import { renderReportHtml } from "./render-html";
import { renderReportMarkdown } from "./render-markdown";
import { verifyEvidenceBundle } from "@/features/evidence/lib/validation";
import { verifiedExportVersion } from "@/features/memory/lib/export";
import { verifiedReadinessExport } from "@/features/research-readiness/lib/export";
import { verifiedNumericExport } from "@/features/numeric-review/lib/export";
import { reportJson } from "./report-json";

/** The caller captures the selected version before awaiting this module. */
export async function serializeReportExport(taskId: string, origin: TaskOrigin, frozenVersion: ReportVersion, language: SystemLanguage, format: ExportFormat): Promise<{ content: string; suggestedName: string }> {
  if (frozenVersion.evidenceValidation) throw new Error(`Evidence bundle is invalid: ${frozenVersion.evidenceValidation.reason}`);
  if (frozenVersion.evidenceBundle) frozenVersion.evidenceBundle = await verifyEvidenceBundle(frozenVersion.evidenceBundle, frozenVersion.reportSections);
  frozenVersion = await verifiedExportVersion(frozenVersion);
  frozenVersion = await verifiedReadinessExport(frozenVersion);
  frozenVersion = await verifiedNumericExport(taskId, frozenVersion);
  frozenVersion = await verifiedIdentityExport(frozenVersion);
  const document = buildReportDocument(taskId, origin, frozenVersion, language);
  const content = format === "json" ? JSON.stringify(reportJson(taskId, origin, frozenVersion, { memoryHashesVerified: Boolean(frozenVersion.memoryBundle) }), null, 2) : format === "html"
    ? renderReportHtml(document)
    : renderReportMarkdown(document);
  return { content, suggestedName: reportExportFilename(frozenVersion, format) };
}
