export type ReportCitations = {
  targets: ReadonlyMap<string, string>;
  numbers: ReadonlyMap<string, number>;
};

export function reportEvidenceHref(targetId: string): string {
  return `#${encodeURIComponent(targetId)}`;
}

type MarkdownNode = {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  url?: string;
  data?: Record<string, unknown>;
};
const excluded = new Set(["link", "linkReference", "image", "imageReference", "code", "inlineCode", "html"]);

// Operate on parsed prose, never on the saved text or the export document.
export function remarkReportCitations(citations: ReportCitations) {
  return (tree: MarkdownNode) => {
    function visit(node: MarkdownNode) {
      if (!node.children || excluded.has(node.type)) return;
      node.children = node.children.flatMap((child) => {
        if (child.type !== "text" || typeof child.value !== "string") {
          visit(child);
          return [child];
        }
        const value = child.value;
        const pieces: MarkdownNode[] = [];
        let consumed = 0;
        for (const match of value.matchAll(/\[E:(ev-[a-f0-9]{32})\]/g)) {
          const target = citations.targets.get(match[1]);
          if (!target) continue;
          const start = match.index!;
          if (start > consumed) pieces.push({ type: "text", value: value.slice(consumed, start) });
          pieces.push({ type: "link", url: reportEvidenceHref(target), children: [{ type: "text", value: `[${citations.numbers.get(match[1])}]` }],
            data: { hProperties: { "data-evidence-id": match[1] } } });
          consumed = start + match[0].length;
        }
        if (!pieces.length) return [child];
        if (consumed < value.length) pieces.push({ type: "text", value: value.slice(consumed) });
        return pieces;
      });
    }
    visit(tree);
  };
}

