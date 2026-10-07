import { agentTeams, type AnalysisTask } from "@/lib/types";
import { agentDisplayStatus, type AgentDisplayStatus, type TaskDisplayStatus } from "@/components/task-center/queue/task-display-status";

export type OfficeState = AgentDisplayStatus | "not_selected";
export type OfficeSeat = { agent: string; team: string; number: number; x: number; z: number; state: OfficeState };
const positions: Record<string, [number, number]> = {
  "Market Analyst": [-5.4, -4], "Sentiment Analyst": [-1.8, -4], "News Analyst": [1.8, -4], "Fundamentals Analyst": [5.4, -4],
  "Bull Researcher": [-5.4, 0], "Bear Researcher": [-1.8, 0], "Research Manager": [1.8, 0], Trader: [5.4, 0],
  "Aggressive Analyst": [-5.4, 4], "Neutral Analyst": [-1.8, 4], "Conservative Analyst": [1.8, 4], "Portfolio Manager": [5.4, 4],
};
export const officeColors: Record<OfficeState, string> = {
  pending: "#64748b", in_progress: "#38bdf8", completed: "#34d399", error: "#fb7185", sync_pending: "#fbbf24", stopped: "#94a3b8", not_selected: "#334155",
};

export function officeSeats(task: AnalysisTask, status: TaskDisplayStatus): OfficeSeat[] {
  return agentTeams.flatMap(({ team, agents }) => agents.map(agent => {
    const [x, z] = positions[agent];
    const recorded = task.agentStatuses[agent];
    return { agent, team, x, z, number: Object.keys(positions).indexOf(agent) + 1,
      state: recorded === undefined ? "not_selected" as const : agentDisplayStatus(recorded, status) };
  }));
}

/** Follow recorded activity, then unresolved work, then the latest delivered role. */
export function officeFocus(seats: OfficeSeat[]): string {
  return (seats.find(seat => seat.state === "in_progress")
    ?? seats.find(seat => ["error", "sync_pending", "stopped"].includes(seat.state))
    ?? [...seats].reverse().find(seat => seat.state === "completed")
    ?? seats.find(seat => seat.state === "pending"))?.agent ?? "";
}
