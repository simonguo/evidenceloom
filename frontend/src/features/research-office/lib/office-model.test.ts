import { describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { officeFocus, officeSeats } from "./office-model";

describe("office reflects actual research state", () => {
  it("leaves bypassed synthesis roles unassigned when the input gate returns review", () => {
    const task = createFictionalDemoTask("en");
    task.decision = "REVIEW";
    task.agentStatuses = { "Market Analyst": "completed", "News Analyst": "completed", "Portfolio Manager": "completed" };
    const seats = officeSeats(task, "completed");
    expect(seats.filter(seat => seat.state === "completed").map(seat => seat.agent)).toEqual(["Market Analyst", "News Analyst", "Portfolio Manager"]);
    expect(seats.find(seat => seat.agent === "Bull Researcher")?.state).toBe("not_selected");
    expect(seats.find(seat => seat.agent === "Trader")?.state).toBe("not_selected");
    expect(seats.some(seat => seat.state === "in_progress" || seat.state === "pending")).toBe(false);
    expect(officeFocus(seats)).toBe("Portfolio Manager");
  });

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

  it("follows working roles, surfaces unresolved work, then settles on the last delivered role", () => {
    const task = createFictionalDemoTask("en");
    task.agentStatuses = { "Market Analyst": "completed", "News Analyst": "in_progress", "Portfolio Manager": "pending" };
    expect(officeFocus(officeSeats(task, "running"))).toBe("News Analyst");
    for (const status of ["stopped", "error", "result_pending"] as const) {
      expect(officeFocus(officeSeats(task, status))).toBe("News Analyst");
    }
    task.agentStatuses["News Analyst"] = "completed";
    expect(officeFocus(officeSeats(task, "running"))).toBe("News Analyst");
    task.agentStatuses["Portfolio Manager"] = "completed";
    expect(officeFocus(officeSeats(task, "completed"))).toBe("Portfolio Manager");
    task.agentStatuses = {};
    expect(officeFocus(officeSeats(task, "idle"))).toBe("");
  });
});
