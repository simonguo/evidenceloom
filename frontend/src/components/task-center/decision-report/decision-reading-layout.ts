type Node = {
  type: string;
  depth?: number;
  value?: string;
  children?: Node[];
  data?: { hName?: string; hProperties?: Record<string, string> };
};

const labels: Record<string, string> = {
  "executive summary": "summary", "决策摘要": "summary", "执行摘要": "summary", "结论摘要": "summary",
  "key reasons": "reasons", "关键依据": "reasons",
  "main risks": "risks", "主要风险": "risks",
  "next steps": "actions", "next step": "actions", "下一步": "actions",
  "review conditions": "conditions", "what would change the view": "conditions", "改变判断的条件": "conditions",
};
const text = (node: Node): string => node.value ?? node.children?.map(text).join("") ?? "";

function marker(node: Node) {
  if (node.type === "heading") return { label: text(node).trim().toLowerCase(), depth: node.depth! };
  const [first, second] = node.children ?? [];
  if (node.type === "paragraph" && first?.type === "strong" && second?.type === "text" && /^\s*[:：]/.test(second.value ?? "")) {
    return { label: text(first).trim().toLowerCase(), depth: 0 };
  }
}

const wrap = (children: Node[], properties: Record<string, string>): Node => ({
  type: "decisionReadingBlock", children, data: { hName: "div", hProperties: properties },
});

/** Lay out explicitly labelled decision sections without rewriting or omitting their content. */
export function remarkDecisionReadingLayout() {
  return (tree: Node) => {
    const nodes = tree.children;
    if (!nodes) return;
    const blocks: Node[] = [];
    for (let index = 0; index < nodes.length;) {
      const start = marker(nodes[index]);
      const kind = start && labels[start.label];
      if (!start || !kind) { blocks.push(nodes[index++]); continue; }
      let end = index + 1;
      for (; end < nodes.length; end++) {
        const next = marker(nodes[end]);
        if (next && (next.depth === 0 || start.depth === 0 || next.depth <= start.depth || labels[next.label])) break;
      }
      const surface = kind === "summary" ? "text-base text-zinc-200"
        : kind === "risks" ? "rounded-lg border border-amber-900/50 bg-amber-950/10 p-4"
          : kind === "actions" ? "rounded-lg border border-sky-900/60 bg-sky-950/20 p-4"
            : "rounded-lg border border-zinc-800 p-4";
      blocks.push(wrap(nodes.slice(index, end), {
        "data-decision-section": kind,
        className: `my-4 ${surface} [&>:first-child]:mt-0 [&>:last-child]:mb-0`,
      }));
      index = end;
    }
    // Pair adjacent reasons and risks only; keep every other block in its original order.
    const arranged: Node[] = [];
    for (let index = 0; index < blocks.length; index++) {
      const first = blocks[index].data?.hProperties?.["data-decision-section"];
      const second = blocks[index + 1]?.data?.hProperties?.["data-decision-section"];
      if ((first === "reasons" && second === "risks") || (first === "risks" && second === "reasons")) {
        arranged.push(wrap(blocks.slice(index, index + 2), { className: "my-4 grid gap-4 md:grid-cols-2 [&>div]:my-0", "data-decision-layout": "reasons-and-risks" }));
        index++;
      } else arranged.push(blocks[index]);
    }
    tree.children = arranged;
  };
}
