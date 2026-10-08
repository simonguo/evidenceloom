import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { ReportVersionPreview } from "./ReportVersionPreview";

const reads = vi.hoisted(() => new Map<string, ReturnType<typeof vi.fn>>());
vi.mock("../hooks/useSavedReportCitations", () => ({ useSavedReportCitations: () => undefined }));
vi.mock("../lib/report-content", async original => {
  const actual = await original<typeof import("../lib/report-content")>();
  return { ...actual, buildReportPreview: (...args: Parameters<typeof actual.buildReportPreview>) => {
    const preview = actual.buildReportPreview(...args);
    return { ...preview, sections: preview.sections.map(section => {
      const readContent = vi.fn(section.readContent);
      reads.set(`${args[0].id}:${section.id}`, readContent);
      return { ...section, readContent };
    }) };
  } };
});

it("assembles only the selected analyst report and drops their open state on a version change", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div"), root = createRoot(container);
  const saved = createFictionalDemoTask("en").reportVersions[0];
  const first = { ...saved, id: "first", reportSections: {
    final_trade_decision: "First decision.", market_report: "First market. ".repeat(2000),
    sentiment_report: "First sentiment.", news_report: "First news.", fundamentals_report: "First fundamentals.", investment_plan: "First debate.", trader_investment_plan: "First plan.",
  } };
  const second = { ...first, id: "second", reportSections: { ...first.reportSections, final_trade_decision: "Second decision.", market_report: "Second market." } };
  const render = (version: typeof first) => act(async () => root.render(createElement(ReportVersionPreview, { version, taskId: "task", origin: "analysis", language: "en" })));
  const open = (label: string) => act(async () => {
    const details = [...container.querySelectorAll("details")].find(node => node.querySelector("summary")?.textContent === label)!;
    details.open = true; details.dispatchEvent(new Event("toggle"));
  });
  const count = (version: string, group: string) => reads.get(`${version}:${group}`)!.mock.calls.length;
  try {
    reads.clear(); await render(first);
    expect(count("first", "risk-and-portfolio")).toBe(1);
    expect(count("first", "market_report")).toBe(0);
    await open("Read full analysis");
    for (const group of ["market_report", "sentiment_report", "news_report", "fundamentals_report", "research-debate", "trading-plan"]) expect(count("first", group)).toBe(0);
    await open("Market Analysis");
    expect(count("first", "market_report")).toBe(1);
    expect(container.textContent).toContain(first.reportSections.market_report.trim());
    expect(container.textContent).not.toContain("First sentiment.");
    expect(count("first", "sentiment_report")).toBe(0);
    await open("Sentiment Analysis");
    expect(count("first", "sentiment_report")).toBe(1);
    expect(container.textContent).toContain("First sentiment.");
    expect(count("first", "research-debate")).toBe(0);
    for (const key of ["news_report", "fundamentals_report"]) expect(count("first", key)).toBe(0);
    expect(container.textContent).not.toContain("First news.");
    expect(container.textContent).not.toContain("First fundamentals.");
    await render(second);
    expect(container.textContent).toContain("Second decision.");
    expect(container.textContent).not.toContain("First market.");
    expect(count("second", "market_report")).toBe(0);
    await open("Read full analysis"); await open("Market Analysis");
    expect(count("second", "market_report")).toBe(1);
    expect(container.textContent).toContain("Second market.");
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});
