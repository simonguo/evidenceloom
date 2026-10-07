import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ReportMarkdown } from "../components/ReportMarkdown";
import { decisionFirstPlugins, decisionReportPlugins, remarkDecisionReadingLabels } from "./decision-first-markdown";

it("reads the explicit decision first while preserving discussion, nested sections, code and source text", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"), root = createRoot(element);
  const content = "### Conservative Analyst Analysis\n\nFictional risk.\n\n```md\n### Portfolio Manager Decision\n```\n\n### Portfolio Manager Decision\n\nFictional conclusion.\n\n#### Conditions\n\nFictional trigger.\n\n### Appendix\n\nRetained appendix.";
  try {
    await act(async () => root.render(createElement(ReportMarkdown, { content, remarkPlugins: decisionFirstPlugins })));
    expect([...element.querySelectorAll("h3")].map((node) => node.textContent)).toEqual(["Portfolio Manager Decision", "Conservative Analyst Analysis", "Appendix"]);
    expect(element.querySelector("h4")?.textContent).toBe("Conditions"); expect(element.querySelector("code")?.textContent).toContain("### Portfolio Manager Decision");
    expect(element.textContent).toContain("Fictional risk"); expect(element.textContent).toContain("Retained appendix");
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});

it("localizes explicit reader labels without changing quoted examples, prose or source", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"), root = createRoot(element);
  const content = "**Executive Summary**: Original judgment.\n\n## Main Risks\n\nOriginal risk.\n\n> **Executive Summary**: Quoted example.\n\nThe phrase **Executive Summary** appears in prose.\n\n`Main Risks`";
  try {
    await act(async () => root.render(createElement(ReportMarkdown, { content, remarkPlugins: [[remarkDecisionReadingLabels, { language: "zh" }]] })));
    expect(element.querySelector("strong")?.textContent).toBe("决策摘要");
    expect(element.querySelector("h2")?.textContent).toBe("主要风险");
    expect(element.querySelector("blockquote strong")?.textContent).toBe("Executive Summary");
    expect(element.textContent).toContain("The phrase Executive Summary appears in prose.");
    expect(element.querySelector("code")?.textContent).toBe("Main Risks");
    expect(content).toContain("## Main Risks");
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});

it("omits only a duplicate leading rating and preserves conflicting ratings, prose and code", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"), root = createRoot(element);
  const content = "**Rating**: REVIEW\n\n## 暂不形成买卖建议\n\n缺少行情。\n\n`Rating: REVIEW`";
  try {
    await act(async () => root.render(createElement(ReportMarkdown, { content, remarkPlugins: decisionReportPlugins("REVIEW") })));
    expect(element.querySelector("h2")?.textContent).toBe("暂不形成买卖建议");
    expect(element.querySelector("p")?.textContent).toBe("缺少行情。");
    expect(element.querySelector("code")?.textContent).toBe("Rating: REVIEW");
    expect(content.startsWith("**Rating**: REVIEW")).toBe(true);
    for (const rating of ["Buy", ""]) {
      await act(async () => root.render(createElement(ReportMarkdown, { content, remarkPlugins: decisionReportPlugins(rating) })));
      expect(element.querySelector("p")?.textContent).toBe("Rating: REVIEW");
    }
    const saved = "### Conservative Analyst Analysis\n\nRetained risk.\n\n### Portfolio Manager Decision\n\n**Rating**: Hold\n\nRetained decision.";
    await act(async () => root.render(createElement(ReportMarkdown, { content: saved, remarkPlugins: decisionReportPlugins("Hold") })));
    expect(element.textContent).not.toContain("Rating: Hold");
    expect(element.textContent).toContain("Retained risk."); expect(element.textContent).toContain("Retained decision.");
    const explanation = "Rating: Hold — only while this condition lasts.";
    await act(async () => root.render(createElement(ReportMarkdown, { content: explanation, remarkPlugins: decisionReportPlugins("Hold") })));
    expect(element.textContent).toBe(explanation);
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});
