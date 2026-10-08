import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportMarkdown } from "../components/ReportMarkdown";
import { remarkDecisionReadingLayout } from "./decision-reading-layout";

function render(content: string, layout = true) {
  const html = renderToStaticMarkup(createElement(ReportMarkdown, {
    content, remarkPlugins: layout ? [remarkDecisionReadingLayout] : [],
  }));
  return new DOMParser().parseFromString(html, "text/html").body;
}

describe("decision brief layout", () => {
  it.each([
    ["Executive Summary", "Key Reasons", "Main Risks", "Next Steps", "Review Conditions"],
    ["决策摘要", "关键依据", "主要风险", "下一步", "改变判断的条件"],
  ])("keeps the %s content and sources while pairing reasons with risks", (summary, reasons, risks, actions, conditions) => {
    const content = `**${summary}**: Wait for acceptance.\n\n## ${reasons}\n\n- [Orders](https://example.com/orders) improved.\n\n### Limitation\n\nOrders are not accepted delivery.\n\n## ${risks}\n\n- Cancellation remains possible.\n\n## ${actions}\n\n- Check the acceptance announcement.\n\n## ${conditions}\n\nReassess only after delivery.\n\n**Investment Thesis**: Complete saved reasoning.\n\n**Price Target**: 120, conditional on acceptance.`;
    const body = render(content);
    const paired = body.querySelector('[data-decision-layout="reasons-and-risks"]')!;
    expect([...paired.children].map(node => node.getAttribute("data-decision-section"))).toEqual(["reasons", "risks"]);
    expect(paired.querySelector('[data-decision-section="reasons"]')?.textContent).toContain("Orders are not accepted delivery.");
    expect(body.querySelector('[data-decision-section="actions"]')?.textContent).toContain("Check the acceptance announcement.");
    expect(body.querySelector('[data-decision-section="conditions"]')?.textContent).not.toContain("Complete saved reasoning.");
    expect(body.querySelector("a")?.getAttribute("href")).toBe("https://example.com/orders");
    expect(body.textContent?.replace(/\s/g, "")).toBe(render(content, false).textContent?.replace(/\s/g, ""));
  });

  it("does not move a condition between reasons and risks or absorb it into a card", () => {
    const content = "## Key Reasons\n\nDemand improved.\n\n## Execution prerequisite\n\nDo not proceed without confirmed holdings.\n\n## Main Risks\n\nDemand may reverse.";
    const body = render(content);
    expect(body.querySelector("[data-decision-layout]")).toBeNull();
    expect(body.querySelector('[data-decision-section="reasons"]')?.textContent).not.toContain("confirmed holdings");
    expect([...body.querySelectorAll("h2")].map(node => node.textContent)).toEqual(["Key Reasons", "Execution prerequisite", "Main Risks"]);
    expect(body.textContent?.replace(/\s/g, "")).toBe(render(content, false).textContent?.replace(/\s/g, ""));
  });

  it("leaves quoted, inline and code examples in their original reading layout", () => {
    const content = "> ## Main Risks\n> Quoted example.\n\n```md\n## Key Reasons\nExample.\n```\n\nA paragraph mentions **Next Steps**: keep reading.\n\n## Unfamiliar legacy report\n\nOriginal report.";
    const body = render(content);
    expect(body.querySelector("[data-decision-section]")).toBeNull();
    expect(body.innerHTML).toBe(render(content, false).innerHTML);
  });
});
