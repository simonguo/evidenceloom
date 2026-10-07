import { expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { buildReportDocument, buildReportMetadata } from "./report-document";
import * as evidenceExport from "@/features/evidence/lib/export";

it("builds identical metadata without preparing an evidence export", () => {
  const task = createFictionalDemoTask("en"), version = task.reportVersions[0];
  const expected = buildReportDocument(task.id, task.origin, version, "en").metadata;
  const exportEvidence = vi.spyOn(evidenceExport, "exportEvidence");
  try {
    expect(buildReportMetadata(task.id, version, "en")).toEqual(expected);
    expect(exportEvidence).not.toHaveBeenCalled();
  } finally { exportEvidence.mockRestore(); }
});
