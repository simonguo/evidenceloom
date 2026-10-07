import { describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { officeSeats } from "./office-model";

describe("office reflects actual research state", () => {
  it("never keeps a worker animated after a stop, unresolved result, or failure", () => {
    const task = createFictionalDemoTask("en");
    task.agentStatuses = { "Market Analyst": "in_progress", "News Analyst": "completed" };
    const states = (status: Parameters<typeof officeSeats>[1]) => officeSeats(task, status).map(seat => seat.state);
    expect(states("running").filter(state => state === "in_progress")).toHaveLength(1);
    for (const status of ["stopped", "error", "stopping", "result_pending", "cleanup_failed", "queued", "completed"] as const) {
      expect(states(status)).not.toContain("in_progress");
      expect(states(status).filter(state => state === "completed")).toHaveLength(1);
    }
    expect(states("stopped")).toContain("stopped");
    expect(states("result_pending")).toContain("sync_pending");
    expect(states("running").filter(state => state === "not_selected")).toHaveLength(10);
  });
});
