import { identityMarkdown } from "@/features/source-identity/lib/render-appendix";
import { numericMarkdown } from "@/features/numeric-review/lib/render-appendix";
import type { ReportDocument } from "../types";
import { evidenceAbsent, evidenceNotice, linkEvidenceCitations } from "@/features/evidence/lib/export";
import { renderReadinessMarkdown } from "@/features/research-readiness/lib/render-appendix";
import { renderMemoryMarkdown } from "@/features/memory/lib/render-appendix";
import { fencedJson } from "./markdown-fence";
import { exportReading } from "./export-reading";

export function renderReportMarkdown(document: ReportDocument) {
  const invalid = document.evidence.invalid ?? document.version.evidenceValidation;
  if (invalid) document = { ...document, evidence: { invalid } };
  const reading = exportReading(document);
  const warning = document.fictionalNotice
    ? `> **${escapeInline(document.fictionalNotice)}**\n\n`
    : "";
  const metadata = document.metadata
    .map(([label, value]) => `| ${escapeTable(label)} | ${escapeTable(value)} |`)
    .join("\n");
  const sections = reading.sections
    .map((section, index) => `## ${index + 1}. ${section.title}\n\n${linkEvidenceCitations(section.content, document.evidence.bundle)}`)
    .join("\n\n");
  const quality = document.outputQuality;
  const qualityEntries = quality.entries.length
    ? quality.entries.map((entry) => [
      `- **${entry.agent}: ${entry.status}** — ${entry.schema} · ${entry.source}`,
      ...(entry.reason ? [`  ${entry.reason}`] : []),
    ].join("\n")).join("\n\n")
    : quality.emptyMessage;

  return [
    `# ${escapeInline(document.title)}`,
    "",
    warning.trimEnd(),
    `**${reading.judgmentLabel}${document.language === "zh" ? "：" : ": "}${escapeInline(reading.judgment)}**`,
    "",
    ...reading.facts.map(([label, value]) => `- ${label}: ${escapeInline(value)}`),
    "",
    `> ${escapeInline(document.disclaimer)}`,
    "",
    sections,
    "",
    `## ${reading.recordTitle}`,
    "",
    "| Metadata | Value |",
    "| --- | --- |",
    metadata,
    "",
    `## ${quality.title}`,
    "",
    quality.disclaimer,
    "",
    qualityEntries,
    "",
    renderEvidenceAppendix(document),
    renderMemoryMarkdown(document.version, document.language),
    renderReadinessMarkdown(document.version, document.language),
    numericMarkdown(document.taskId, document.version, document.language),
    identityMarkdown(document.version, document.language),
    "",
  ].filter((line, index, lines) => line || lines[index - 1] !== "").join("\n");
}

function renderEvidenceAppendix(document: ReportDocument) {
  const bundle = document.evidence.bundle;
  const title = document.language === "zh" ? "研究证据附录" : "Research evidence appendix";
  if (!bundle) return `\n## ${title}\n\n${evidenceAbsent(document.language, document.evidence.invalid)}\n`;
  return `\n## ${title}\n\n${evidenceNotice(document.language)}\n\nBundle SHA-256: ${bundle.bundle_sha256}\n\n${bundle.records.map((record) => `<a id="${record.id}"></a>\n\n### [E:${record.id}] · ${record.tool}\n\nOutput SHA-256: ${record.output_sha256}\n`).join("\n")}\n### ${document.language === "zh" ? "完整证据包（含所有内容）" : "Complete evidence bundle (all payloads included)"}\n\n${fencedJson(bundle)}\n`;
}

function escapeTable(value: string) {
  return escapeInline(value).replaceAll("|", "\\|").replaceAll("\n", "<br>");
}

function escapeInline(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("`", "\\`");
}
