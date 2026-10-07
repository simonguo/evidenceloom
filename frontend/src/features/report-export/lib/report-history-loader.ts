import type { ReportVersionsPanel } from "../components/ReportVersionsPanel";

type Panel = typeof ReportVersionsPanel;
let ready: Panel | undefined;
let pending: Promise<Panel> | undefined;

export const readyReportHistory = () => ready;

export function loadReportHistory(): Promise<Panel> {
  if (ready) return Promise.resolve(ready);
  return pending ??= import("../components/ReportVersionsPanel").then(module => {
    ready = module.ReportVersionsPanel;
    return ready;
  }).catch(error => {
    pending = undefined;
    throw error;
  });
}
