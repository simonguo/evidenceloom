import { expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { researchScopeLabel, savedReportScopeLabel } from "./research-scope";

it("does not turn absent, invalid or unfamiliar scope into a complete research claim", () => {
  for (const value of [undefined, null, [], "market", ["market", "unknown"], ["constructor"], ["market", null]]) {
    expect(researchScopeLabel(value, "zh")).toBe("未完整记录");
    expect(researchScopeLabel(value, "en")).toBe("Not fully recorded");
  }
  expect(researchScopeLabel(["market", "market"], "en")).toBe("Technicals only");
});

it("uses the saved task scope only when runtime scope was not recorded", () => {
  const version = createFictionalDemoTask("en").reportVersions[0];
  version.task.analysts = ["fundamentals"];
  expect(savedReportScopeLabel({ ...version, run: null }, "en")).toBe("Fundamentals only");
  expect(savedReportScopeLabel({ ...version, run: { ...version.run!, runtimeRunSettings: {} } }, "en")).toBe("Fundamentals only");
  for (const analysts of [[], ["market", "unrecorded"]]) {
    expect(savedReportScopeLabel({ ...version, run: { ...version.run!, runtimeRunSettings: { analysts } } }, "en")).toBe("Not fully recorded");
  }
});
