"use client";

import ReactMarkdown from "react-markdown";
import { memo, type ComponentProps } from "react";
import remarkGfm from "remark-gfm";

const table: NonNullable<ComponentProps<typeof ReactMarkdown>["components"]>["table"] = ({ node: _node, ...props }) => (
  <div className="report-table-scroll" tabIndex={0}>
    <table {...props} />
  </div>
);
const researchInputComponents = { img: () => null };

export const ReportMarkdown = memo(function ReportMarkdown({ content, remarkPlugins = [], components }: {
  content: string;
  remarkPlugins?: ComponentProps<typeof ReactMarkdown>["remarkPlugins"];
  components?: ComponentProps<typeof ReactMarkdown>["components"];
}) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, ...(remarkPlugins ?? [])]}
      components={{ table, ...components }}
      className="report-markdown prose prose-invert prose-sm max-w-none prose-headings:text-white prose-a:text-zinc-300 prose-strong:text-slate-100"
    >
      {content}
    </ReactMarkdown>
  );
});

export function ResearchInputMarkdown({ content }: { content: string }) {
  // Preserve exact whitespace in plain tool output without building a Markdown tree.
  if (!/(?:^ {0,3}(?:#{1,6}\s|>|[-+]\s|\d+[.)]\s|[-=]{3,})|[|`*~]|__|\]\(|https?:\/\/)/m.test(content)) {
    return <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 [overflow-wrap:anywhere]">{content}</pre>;
  }
  return <ReportMarkdown content={content} components={researchInputComponents} />;
}
