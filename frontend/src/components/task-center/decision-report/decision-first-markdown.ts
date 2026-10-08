type MarkdownNode = { type: string; depth?: number; value?: string; children?: MarkdownNode[] };
export const decisionHeadings: ReadonlySet<string> = new Set(["portfolio manager decision", "final decision", "最终决策", "组合经理决策"]);
const text = (node: MarkdownNode): string => node.value ?? node.children?.map(text).join("") ?? "";

/** Move an explicit decision section before the discussion, without rewriting saved prose. */
export function remarkDecisionFirst() {
  return (tree: MarkdownNode) => {
    const nodes = tree.children;
    if (!nodes) return;
    const matches = nodes.map((node, index) => node.type === "heading" && decisionHeadings.has(text(node).trim().toLowerCase()) ? index : -1).filter((index) => index >= 0);
    if (matches.length !== 1 || matches[0] === 0) return;
    const start = matches[0], depth = nodes[start].depth!;
    let end = start + 1;
    while (end < nodes.length && !(nodes[end].type === "heading" && nodes[end].depth! <= depth)) end += 1;
    tree.children = [...nodes.slice(start, end), ...nodes.slice(0, start), ...nodes.slice(end)];
  };
}
export const decisionFirstPlugins = [remarkDecisionFirst];

/** The page header already shows this exact rating; keep conflicts and saved text intact. */
export function remarkDecisionLabel({ rating }: { rating: string }) {
  return (tree: MarkdownNode) => {
    const nodes = tree.children;
    if (!nodes?.length) return;
    const index = nodes[0].type === "heading" && decisionHeadings.has(text(nodes[0]).trim().toLowerCase()) ? 1 : 0;
    const node = nodes[index];
    if (node?.type !== "paragraph") return;
    const match = text(node).trim().match(/^Rating:\s*(Buy|Overweight|Hold|Underweight|Sell|REVIEW)$/i);
    if (match && match[1].toLowerCase() === rating.trim().toLowerCase()) nodes.splice(index, 1);
  };
}

export function decisionReportPlugins(rating: string) {
  return [...decisionFirstPlugins, [remarkDecisionLabel, { rating }] as [typeof remarkDecisionLabel, { rating: string }]];
}

const readerLabels: Record<string, string> = {
  "executive summary": "决策摘要", "key reasons": "关键依据", "main risks": "主要风险",
  "next steps": "下一步", "next step": "下一步",
  "review conditions": "改变判断的条件", "what would change the view": "改变判断的条件",
  "investment thesis": "详细论证", "price target": "目标价", "time horizon": "适用周期",
};

/** Localize explicit display labels only, leaving prose, examples and saved bytes intact. */
export function remarkDecisionReadingLabels({ language }: { language: string }) {
  return (tree: MarkdownNode) => {
    if (language !== "zh") return;
    for (const node of tree.children ?? []) {
      if (node.type === "heading") {
        const translated = readerLabels[text(node).trim().toLowerCase()];
        if (translated) node.children = [{ type: "text", value: translated }];
      } else if (node.type === "paragraph") {
        const first = node.children?.[0], next = node.children?.[1];
        const translated = first?.type === "strong" && readerLabels[text(first).trim().toLowerCase()];
        if (translated && next?.type === "text" && /^\s*[:：]/.test(next.value ?? "")) first!.children = [{ type: "text", value: translated }];
      }
    }
  };
}
