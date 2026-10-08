import { expect, it } from "vitest";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { buildReportDocument } from "./report-document";
import { renderReportHtml } from "./render-html";
import { renderReportMarkdown } from "./render-markdown";
import { reportJson } from "./report-json";

it.each(["zh", "en"] as const)("puts the selected judgment and full decision before research and technical records (%s)", language => {
  const task = createFictionalDemoTask(language), original = task.reportVersions[0];
  const version = { ...original, decision: "REVIEW", task: { ...original.task, analysisDate: "2025-02-03", analysts: ["market"] as const }, run: null,
    reportSections: {
      market_report: "SAVED-MARKET-PROSE",
      investment_plan: "SAVED-DEBATE-PROSE",
      trader_investment_plan: "SAVED-TRADING-PROSE",
      final_trade_decision: "SAVED-FINAL-PROSE\n\n## Main Risks\n\nKEEP-ALL-RISKS\n\n## Next steps\n\nKEEP-NEXT-STEPS",
    } };
  const document = buildReportDocument(task.id, task.origin, { ...version, task: { ...version.task, analysts: [...version.task.analysts] } }, language);
  const frozen = JSON.stringify(document), jsonBefore = JSON.stringify(reportJson(task.id, task.origin, document.version));
  const html = renderReportHtml(document), markdown = renderReportMarkdown(document);
  const dom = new DOMParser().parseFromString(html, "text/html");
  const header = dom.querySelector("header")!;
  expect(header.querySelector(".judgment strong")?.textContent).toBe(language === "zh" ? "暂不判断" : "No recommendation");
  expect(header.textContent).toContain("2025-02-03");
  expect(header.textContent).toContain(language === "zh" ? "仅技术面" : "Technicals only");
  expect(header.querySelector(".fictional")).not.toBeNull();
  expect(header.querySelector(".metadata, .quality")).toBeNull();
  expect([...dom.querySelectorAll("main > section")].map(section => section.id).slice(0, 5)).toEqual([
    "risk-and-portfolio", "analyst-reports", "research-debate", "trading-plan", "report-record",
  ]);
  expect(dom.querySelector("nav a")?.getAttribute("href")).toBe("#risk-and-portfolio");
  expect(dom.querySelector("#report-record .metadata")).not.toBeNull();
  expect(dom.querySelector("#report-record .quality")).not.toBeNull();
  expect(markdown.indexOf("SAVED-FINAL-PROSE")).toBeLessThan(markdown.indexOf("SAVED-MARKET-PROSE"));
  expect(markdown.indexOf("SAVED-TRADING-PROSE")).toBeLessThan(markdown.indexOf("| Metadata | Value |"));
  for (const value of Object.values(version.reportSections)) {
    expect(markdown).toContain(value);
    for (const marker of value.match(/(?:SAVED|KEEP)-[A-Z-]+/g)!) {
      expect(html.split(marker)).toHaveLength(2);
      expect(markdown.split(marker)).toHaveLength(2);
    }
  }
  expect(JSON.stringify(document)).toBe(frozen);
  expect(JSON.stringify(reportJson(task.id, task.origin, document.version))).toBe(jsonBefore);
});

it.each(["zh", "en"] as const)("does not turn a saved rating without final prose into a headline recommendation (%s)", language => {
  const task = createFictionalDemoTask(language), version = { ...task.reportVersions[0], decision: "BUY", reportSections: { market_report: "Only saved market research" } };
  const document = buildReportDocument(task.id, task.origin, version, language);
  const html = new DOMParser().parseFromString(renderReportHtml(document), "text/html");
  const expected = language === "zh" ? "未保存最终结论" : "No final conclusion saved";
  expect(html.querySelector(".judgment strong")?.textContent).toBe(expected);
  expect(renderReportMarkdown(document)).toContain(expected);
  expect(html.querySelector("main > section")?.id).toBe("analyst-reports");
  expect(html.querySelector("#risk-and-portfolio")).toBeNull();
  expect(html.querySelector("#analyst-reports")?.textContent).toContain("Only saved market research");
});
