"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getRuntimeAdapter } from "@/lib/runtime";
import type { AnalysisTask, ReportVersion, SystemLanguage } from "@/lib/types";
import type { ExportFormat } from "../types";
import { selectedReportVersion } from "../lib/selected-report";

export type ReportVersionSelection = {
  versionId?: string;
  onSelect: (versionId: string) => void;
};

export function useReportExport(task: AnalysisTask, language: SystemLanguage, selection?: ReportVersionSelection) {
  const versions = useMemo(
    () => [...task.reportVersions].sort((a, b) => b.versionNumber - a.versionNumber),
    [task.reportVersions],
  );
  const [localVersionId, setLocalVersionId] = useState(versions[0]?.id ?? "");
  const selectedVersionId = selection ? selection.versionId ?? "" : localVersionId;
  const onSelect = selection?.onSelect;
  const setSelectedVersionId = useCallback((id: string) => {
    if (onSelect) onSelect(id);
    else setLocalVersionId(id);
  }, [onSelect]);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (selectedVersionId !== (versions[0]?.id ?? "") && !versions.some((version) => version.id === selectedVersionId)) {
      setSelectedVersionId(versions[0]?.id ?? "");
    }
  }, [selectedVersionId, versions, setSelectedVersionId]);

  const selectedVersion = selectedReportVersion(versions, selectedVersionId);

  async function exportVersion(format: ExportFormat) {
    if (!selectedVersion || exporting) return;
    setExporting(format);
    setMessage("");
    try {
      const frozenVersion = JSON.parse(JSON.stringify(selectedVersion)) as ReportVersion;
      const taskId = task.id;
      const origin = task.origin;
      const { serializeReportExport } = await import("../lib/serialize-report-export");
      const serialized = await serializeReportExport(taskId, origin, frozenVersion, language, format);
      const result = await getRuntimeAdapter().saveTextExport({
        ...serialized,
        format,
      });
      setMessage(result.status === "cancelled"
        ? (language === "zh" ? "已取消保存。" : "Save cancelled.")
        : result.path
          ? (language === "zh" ? `已保存到 ${result.path}` : `Saved to ${result.path}`)
          : (language === "zh" ? "报告已下载。" : "Report downloaded."));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setMessage(language === "zh" ? `导出失败：${detail}` : `Export failed: ${detail}`);
    } finally {
      setExporting(null);
    }
  }

  return {
    versions,
    selectedVersion,
    selectedVersionId,
    setSelectedVersionId,
    exporting,
    message,
    exportVersion,
  };
}
