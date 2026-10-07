import { createTranslator } from "@/lib/i18n";

export const recoveryBootstrapNotice = "Native analysis state could not be confirmed. Dispatch remains paused.";
export const recoveryStorageNotice = "Desktop storage and native analysis state could not be confirmed. The displayed reports have not been confirmed saved. Dispatch remains paused.";

const recoveryNotices = new Set<string>([
  recoveryBootstrapNotice,
  recoveryStorageNotice,
  ...(["zh", "en"] as const).flatMap(language => {
    const t = createTranslator(language);
    return (["analysisRecoveryBlocked", "analysisCleanupUnconfirmed", "analysisResultPending",
      "analysisRefreshInterrupted", "analysisRefreshBlocked", "analysisRefreshUnavailable"] as const).map(key => t(key));
  }),
]);

/** Recovery acknowledgement must not erase a newer, unrelated operation's notice. */
export function clearRecoveryNotice(notice: string): string {
  return recoveryNotices.has(notice) ? "" : notice;
}
