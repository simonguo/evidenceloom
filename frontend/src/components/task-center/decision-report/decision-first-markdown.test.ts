import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ReportMarkdown } from "../components/ReportMarkdown";
import { decisionFirstPlugins } from "./decision-first-markdown";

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
