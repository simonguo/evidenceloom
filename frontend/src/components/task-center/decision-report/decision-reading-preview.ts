import { decisionHeadings } from "./decision-first-markdown";

const summaries = new Set(["executive summary", "决策摘要", "执行摘要", "结论摘要"]);
const briefSections = new Set([...summaries, "key reasons", "main risks", "next steps", "next step", "review conditions", "what would change the view", "price target", "time horizon", "关键依据", "主要风险", "下一步", "改变判断的条件", "目标价", "适用周期"]);
const supplements = new Set(["investment thesis", "投资论点", "补充分析", "详细论证"]);
const fields = new Set([...briefSections, ...supplements, "rating", "评级"]);
type Marker = { start: number; depth: number; label: string; kind: "heading" | "field" };
const label = (value: string) => value.trim().replace(/^\*\*(.+)\*\*$/, "$1").toLowerCase();

/** Select existing, explicitly labelled brief sections; never generate or truncate prose. */
export function decisionReadingPreview(content: string): string | undefined {
  if (content.length < 1000) return;
  // These constructs can bind blocks or links across section boundaries. Keep
  // the original document when a standalone excerpt cannot preserve them.
  if (/^ {0,3}(?:<[/!a-z?]|\[[^\]\n]+\]:)/im.test(content)) return;
  const markers: Marker[] = [];
  let fence: { character: string; length: number } | undefined;
  let previousLine = "";
  for (const match of content.matchAll(/^[^\n]*(?:\n|$)/gm)) {
    const line = match[0].replace(/\r?\n$/, "");
    const preceding = previousLine;
    previousLine = line;
    const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence.character && delimiter[1].length >= fence.length && !delimiter[2].trim()) fence = undefined;
      continue;
    }
    if (delimiter) { fence = { character: delimiter[1][0], length: delimiter[1].length }; continue; }
    // Mixed setext/ATX headings cannot be safely scoped by this excerpt scanner.
    if (preceding.trim() && /^ {0,3}(?:=+|-+)[ \t]*$/.test(line)) return;
    const heading = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+[ \t]*)?$/);
    const field = line.match(/^ {0,3}\*\*([^*\n]+)\*\*[：:]/);
    if (heading) markers.push({ start: match.index!, depth: heading[1].length, label: label(heading[2]), kind: "heading" });
    else if (field) markers.push({ start: match.index!, depth: 0, label: label(field[1]), kind: "field" });
  }
  if (fence) return;
  const endOf = (marker: Marker) => markers.find(next => next.start > marker.start
    && (next.kind === "field" || marker.kind === "field" || next.depth <= marker.depth))?.start ?? content.length;
  const decisions = markers.filter(marker => marker.kind === "heading" && decisionHeadings.has(marker.label));
  if (decisions.length > 1) return;
  const scope = decisions[0];
  // Field labels are children of the explicit decision heading, not its end.
  const scopeEnd = scope ? markers.find(next => next.start > scope.start && next.kind === "heading" && next.depth <= scope.depth)?.start ?? content.length : content.length;
  const scoped = markers.filter(marker => marker.start >= (scope?.start ?? 0) && marker.start < scopeEnd && marker !== scope);
  const summary = scoped.filter(marker => summaries.has(marker.label));
  if (summary.length !== 1) return;
  const first = summary[0];
  if (scoped.some(marker => marker.start < first.start && marker.label !== "rating" && marker.label !== "评级")) return;
  const prefix = content.slice(scope?.start ?? 0, first.start);
  if (prefix.length > 400) return;
  const peers = scoped.filter(marker => marker.kind === "field" || first.kind === "field" || marker.depth <= first.depth);
  // An unknown peer section may contain an execution condition or material risk.
  // Fold only a recognized supplement; leave ambiguous report layouts intact.
  if (peers.some(marker => !fields.has(marker.label))) return;
  const selected = peers.filter(marker => briefSections.has(marker.label));
  if (new Set(selected.map(marker => marker.label)).size !== selected.length) return;
  const ranges: Array<{ start: number; end: number }> = [];
  for (const marker of selected) {
    const end = Math.min(endOf(marker), scopeEnd), previous = ranges.at(-1);
    if (previous && marker.start < previous.end) previous.end = Math.max(previous.end, end);
    else ranges.push({ start: marker.start, end });
  }
  // A risk/condition nested inside a supplement, or a later conflicting rating,
  // must not disappear simply because its enclosing section is folded.
  if (scoped.some(marker => marker.start >= first.start
    && (briefSections.has(marker.label) || marker.label === "rating" || marker.label === "评级")
    && !ranges.some(range => marker.start >= range.start && marker.start < range.end))) return;
  const preview = prefix + ranges.map(range => content.slice(range.start, range.end)).join("\n\n");
  // Avoid introducing a disclosure for a short note or a negligible saving.
  return content.length - preview.length >= 500 ? preview : undefined;
}
