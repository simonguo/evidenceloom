import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DecisionSource } from "./DecisionSource";

const verification = vi.hoisted(() => ({ bundle: {} as unknown }));
vi.mock("../hooks/EvidenceVerificationScope", () => ({
  useEvidenceVerification: () => ({ check: { status: "verified" }, bundle: verification.bundle }),
}));

it("renders the original wide Markdown table without trimming a row or loading images", () => {
  const dates = Array.from({ length: 110 }, (_, index) => String(20260930 - index));
  const header = ["指标", ...dates];
  const delimiter = header.map(() => "---:");
  const values = ["归母净利润", ...dates.map(() => "123456.78")];
  const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
  verification.bundle = {
    instrument: "688503.SS", analysis_date: "2026-11-26",
    records: [{ id: "r1", output_sha256: "result", status: "available", sources: [] }],
    artifacts: {
      result: { kind: "tool_text", payload: [
        "[E:r1]", "# Source: AkShare", "",
        row(header), row(delimiter), row(values), "",
        "![tracking](https://example.com/pixel.png)",
      ].join("\n") },
    },
  };

  const html = renderToStaticMarkup(createElement(DecisionSource, {
    task: { ticker: "688503.SS", analysisDate: "2026-11-26", reportSections: {} },
    recordId: "r1", language: "zh",
  }));
  expect(html).toContain('class="report-table-scroll"');
  expect(html).toContain("<table>");
  expect(html).toContain(`>${dates.at(-1)}</th>`);
  expect(html).toContain(">归母净利润</td>");
  expect(html).not.toContain("<img");
});
