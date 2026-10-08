import type { AnalystKey, ReportVersion, SystemLanguage } from "@/lib/types";

const domains: Record<AnalystKey, [string, string]> = {
  market: ["技术面", "Technicals"],
  fundamentals: ["基本面", "Fundamentals"],
  news: ["新闻", "News"],
  social: ["市场情绪", "Sentiment"],
};

/** Names the selected research domains, not their completeness or quality. */
export function researchScopeLabel(analysts: unknown, language: SystemLanguage): string {
  const zh = language === "zh";
  if (!Array.isArray(analysts) || !analysts.length || analysts.some(key => typeof key !== "string" || !Object.hasOwn(domains, key))) {
    return zh ? "未完整记录" : "Not fully recorded";
  }
  const selected = Object.keys(domains).filter(key => analysts.includes(key)) as AnalystKey[];
  const labels = selected.map(key => domains[key][zh ? 0 : 1]);
  return labels.length === 1 ? (zh ? `仅${labels[0]}` : `${labels[0]} only`) : labels.join(" · ");
}

export function savedReportScopeLabel(version: ReportVersion, language: SystemLanguage): string {
  // Prefer the selected version's runtime record. An explicitly empty/unknown
  // runtime scope must not acquire the task snapshot's broader defaults.
  const recorded = version.run?.runtimeRunSettings?.analysts;
  return researchScopeLabel(recorded === undefined ? version.task.analysts : recorded, language);
}
