import type { ComponentProps } from "react";
import type { ReportVersion } from "@/lib/types";
import type { ReportVersionsPanel } from "./components/ReportVersionsPanel";
import type { SavedReportView } from "./components/SavedReportToolsMenu";

export type SavedReportToolView = Exclude<SavedReportView, "reading">;
export type SavedReportToolsProps = ComponentProps<typeof ReportVersionsPanel> & {
  version: ReportVersion; view: SavedReportToolView; exporting: boolean;
};
