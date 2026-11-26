import { agentTeams, type AnalysisTask } from "@/lib/types";
import { agentDisplayStatus, type AgentDisplayStatus, type TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";

export type OfficeState = AgentDisplayStatus | "not_selected";
export type OfficeSeat = { agent: string; team: string; number: number; x: number; z: number; state: OfficeState };
export const officeRoomDepth = 6.6;
export const officeRooms: Record<string, {
  x: number; z: number; width: number; spacing: number; accent: string; flooring: string;
}> = {
  "Analyst Team": { x: -4.55, z: -4.1, width: 17.3, spacing: 3.85, accent: "#82c7f0", flooring: "#304551" },
  "Research Team": { x: -8.85, z: 3.65, width: 9.7, spacing: 2.95, accent: "#7dd9cc", flooring: "#304842" },
  "Trading Team": { x: 9.05, z: -4.1, width: 8.7, spacing: 0, accent: "#e9b885", flooring: "#4a3e35" },
  "Risk Management": { x: 1.4, z: 3.65, width: 9.9, spacing: 3.13, accent: "#d7acf6", flooring: "#443e4e" },
  Portfolio: { x: 10.3, z: 3.65, width: 6.2, spacing: 0, accent: "#ecd496", flooring: "#45433d" },
};

export const officeColors: Record<OfficeState, string> = {
  pending: "#bcc7d6", in_progress: "#54cbff", completed: "#62deb2", error: "#fb8294", sync_pending: "#fbd47b", stopped: "#94a3b8", not_selected: "#8290a1",
};

export function officeSeats(task: AnalysisTask, status: TaskDisplayStatus): OfficeSeat[] {
  let number = 0;
  return agentTeams.flatMap(({ team, agents }) => {
    const { x, z, spacing } = officeRooms[team];
    return agents.map((agent, index) => {
      const recorded = task.agentStatuses[agent];
      return {
        agent, team, number: ++number, x: x + (index - (agents.length - 1) / 2) * spacing, z,
        state: recorded === undefined ? "not_selected" as const : agentDisplayStatus(recorded, status),
      };
    });
  });
}

/** Follow recorded activity, then unresolved work, then the latest delivered role. */
export function officeFocus(seats: OfficeSeat[]): string {
  return (seats.find(seat => seat.state === "in_progress")
    ?? seats.find(seat => ["error", "sync_pending", "stopped"].includes(seat.state))
    ?? [...seats].reverse().find(seat => seat.state === "completed")
    ?? seats.find(seat => seat.state === "pending"))?.agent ?? "";
}
