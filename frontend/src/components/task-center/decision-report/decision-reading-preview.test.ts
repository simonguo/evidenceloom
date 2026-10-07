import { describe, expect, it } from "vitest";
import { decisionReadingPreview } from "./decision-reading-preview";

const long = "Detailed fictional reasoning. ".repeat(100);

describe("existing decision summary selection", () => {
  it("keeps complete summary, risks, conditions, citations and conflicting rating verbatim", () => {
    const summary = "**Executive Summary**: Wait for delivery confirmation [E:ev-11111111111111111111111111111111].\n\nSecond summary paragraph qualifies the first.\n\n";
    const risk = "**Main Risks**: Customers may cancel.\n\n";
    const conditions = "**Review Conditions**: Reassess after acceptance.\n";
    const source = `**Rating**: Sell\n\n${summary}**Investment Thesis**: ${long}\n\n${risk}${conditions}`;
    expect(decisionReadingPreview(source)).toBe(`**Rating**: Sell\n\n${summary}\n\n${risk}\n\n${conditions}`);
    expect(source).toContain(long);
  });

  it("keeps nested paragraphs within a brief section and folds only the separate supplement", () => {
    const brief = "## 决策摘要\n\n等待。\n\n## 关键依据\n\n证据。\n\n### 限制\n\n不能确认交付。\n\n## 主要风险\n\n延期。\n\n## 改变判断的条件\n\n完成验收。\n\n";
    const preview = decisionReadingPreview(brief + "## 补充分析\n\n" + long)!;
    expect(preview).toContain("不能确认交付。");
    expect(preview).toContain("延期。"); expect(preview).toContain("完成验收。");
    expect(preview).not.toContain(long);
  });

  it("selects a unique manager section without confusing another role's summary", () => {
    const source = `### Conservative Analyst Analysis\n\n#### Executive Summary\n\n${long}\n\n### Portfolio Manager Decision\n\n**Rating**: Hold\n\n#### Executive Summary\n\nActual decision.\n\n#### Investment Thesis\n\n${long}\n\n### Appendix\n\nRetained appendix.`;
    const preview = decisionReadingPreview(source)!;
    expect(preview).toContain("Actual decision."); expect(preview).toContain("**Rating**: Hold");
    expect(preview).not.toContain(long); expect(preview).not.toContain("Retained appendix");
  });

  it("does not mistake fenced, indented or quoted examples for summaries", () => {
    for (const example of ["```md\n## Executive Summary\nExample\n```", "~~~~\n**Executive Summary**: Example\n~~~~", "    ## Executive Summary\n    Example", "> ## Executive Summary\n> Example"]) {
      expect(decisionReadingPreview(example + "\n\n## Analysis\n\n" + long)).toBeUndefined();
    }
    const content = `## Executive Summary\n\nReal summary.\n\n## Investment Thesis\n\n${long}\n\n\`\`\`md\n## Executive Summary\nExample\n\`\`\``;
    expect(decisionReadingPreview(content)).toContain("Real summary.");
  });

  it.each([
    `## Executive Summary\n\nOne.\n\n## Executive Summary\n\nTwo.\n\n${long}`,
    `## Executive Summary\n\nOne.\n\n## Main Risks\n\nFirst.\n\n## Main Risks\n\nSecond.\n\n${long}`,
    `## Executive Summary\n\n[Reference][source].\n\n## Thesis\n\n${long}\n\n[source]: https://example.com`,
    `<!--\n## Executive Summary\nHidden example\n-->\n${long}`,
    `## Executive Summary\n\nOne.\n\n## Thesis\n\n${long}\n\n\`\`\`unclosed`,
    `## Unlabelled reasoning\n\n${long}`,
    "## Executive Summary\n\nBrief.\n\n## Investment Thesis\n\nShort note.",
  ])("keeps the whole document for ambiguous, cross-boundary or short content", (content) => {
    expect(decisionReadingPreview(content)).toBeUndefined();
  });

  it("preserves CRLF and does not treat an inline summary phrase as a field", () => {
    const content = `**Rating**: Hold\r\n\r\n**Executive Summary**: Wait.\r\n\r\n**Investment Thesis**: ${long}`;
    expect(decisionReadingPreview(content)).toBe("**Rating**: Hold\r\n\r\n**Executive Summary**: Wait.\r\n\r\n");
    expect(decisionReadingPreview(`A paragraph mentions **Executive Summary**: ${long}`)).toBeUndefined();
  });
});
