"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft, BookOpen, Bookmark, Languages, LayoutDashboard, Plus, Settings, X } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { isTauriRuntime } from "@/lib/runtime";
import { DesktopTitleBar } from "./components/DesktopTitleBar";
import { BrandMark } from "./components/BrandMark";
import { ResearchSearch } from "./components/ResearchSearch";
import { useTrackingOptional } from "@/features/tracking/TrackingProvider";
import { useTaskCenter } from "./context";
import { pageTitle, taskDetailHref } from "./utils";
import { NATIVE_ANALYSIS_CONTROLS_ID, NATIVE_ANALYSIS_STATUS_ID } from "@/features/analysis-recovery/components/NativeAnalysisControls";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { notice, setNotice, runningTask, startingTask, resultPendingTask, cleanupFailedTask, nativeAnalysis,
    nativeAnalysisPanelOpen, showNativeAnalysis, queuedTasks, getTask, getTaskDisplayStatus, activeTaskId,
    settings, saveLanguage, hydrated, sortedTasks, storageState, taskCreationState } = useTaskCenter();
  const [overlay, setOverlay] = useState(false);
  const [switching, setSwitching] = useState(false);
  const language = settings.systemLanguage;
  const t = createTranslator(language);
  const zh = language === "zh";
  const detail = pathname === "/tasks/detail";
  const loading = hydrated === false;
  const needsConfig = hydrated && (!overlay || storageState === "ready" || storageState === "pending")
    && !settings.apiKey && !settings.providerConfigured;
  const executionTask = resultPendingTask ?? cleanupFailedTask ?? startingTask ?? runningTask
    ?? (nativeAnalysis?.taskId ? getTask(nativeAnalysis.taskId) : undefined);
  const status = executionTask && getTaskDisplayStatus(executionTask);
  const tracking = useTrackingOptional();
  const pending = tracking?.rows.filter(row => row.pending).length;
  const nav = [
    { href: "/", label: t("workspace"), icon: LayoutDashboard },
    { href: "/tracking", label: zh ? "跟踪" : "Tracking", icon: Bookmark },
    { href: "/reports", label: zh ? "报告库" : "Reports", icon: BookOpen },
    { href: "/tasks/new", label: zh ? "新建研究" : "New research", icon: Plus },
  ];

  useEffect(() => { setOverlay(isTauriRuntime()); }, []);
  useEffect(() => { document.documentElement.lang = zh ? "zh-CN" : "en"; }, [zh]);

  async function switchLanguage() {
    if (switching || !hydrated) return;
    setSwitching(true);
    try {
      await saveLanguage(zh ? "en" : "zh");
    } catch {
      setNotice(t("languageSaveFailed"));
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className={clsx("flex min-h-dvh flex-col text-zinc-100", overlay && "pt-8")}>
      <DesktopTitleBar enabled={overlay} />
      <header className={clsx("sticky z-20 border-b border-white/[0.09] bg-[#101215]", overlay ? "top-8" : "top-0")}>
        <div className="workspace-container flex flex-wrap items-center justify-between gap-x-2 md:flex-nowrap xl:gap-x-4">
          <Link href="/" className="flex h-14 shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight text-white min-[360px]:text-[17px] md:h-16 md:text-lg">
            <BrandMark aria-hidden="true" className="size-8" />Evidence Loom
          </Link>
          <nav aria-label={zh ? "主导航" : "Main"} className="order-last flex w-full items-stretch justify-between gap-1 md:order-none md:ml-2 md:w-auto md:flex-1 md:justify-start md:gap-2 lg:gap-4 xl:ml-6 xl:gap-6">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} prefetch={false} aria-current={pathname === href ? "page" : undefined}
                className={clsx("inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap border-b-2 px-0.5 text-xs min-[360px]:px-1 min-[360px]:text-[13px] font-medium transition-colors md:h-16 md:gap-2 md:text-sm",
                  pathname === href ? "border-gold text-gold" : "border-transparent text-zinc-400 hover:text-white")}>
                <Icon aria-hidden="true" className="hidden size-4 min-[440px]:block md:hidden lg:block" />{label}
                {href === "/tracking" && !!pending && (
                  <span className="text-xs tabular-nums text-gold">{pending}<span className="sr-only">{zh ? " 只待看" : " pending"}</span></span>
                )}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-2 xl:gap-4">
            <ResearchSearch tasks={sortedTasks} language={language} />
            <span aria-live="polite" className="hidden items-center gap-2 whitespace-nowrap border-l border-white/10 pl-5 text-[13px] text-zinc-300 min-[1360px]:flex">
              <span className={clsx("size-1.5 rounded-full", loading ? "bg-gold motion-safe:animate-pulse" : taskCreationState === "blocked" ? "bg-amber-400" : "bg-emerald-400")} />
              {loading ? t("workspaceLoading") : taskCreationState === "blocked" ? t("taskStorageBlocked") : zh ? "本地工作区" : "Local workspace"}
            </span>
            {pathname !== "/settings" && pathname !== "/diagnostics" && (
              <button type="button" onClick={switchLanguage} disabled={!hydrated || switching || taskCreationState === "blocked"}
                aria-busy={switching} lang={zh ? "en" : "zh-CN"} aria-label={zh ? "Switch to English" : "切换到中文"}
                className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-1.5 text-[13px] font-medium text-zinc-300 hover:bg-white/5 hover:text-white disabled:opacity-50">
                <Languages aria-hidden="true" className="hidden size-4 lg:block" />
                {zh ? <><span className="hidden sm:inline">English</span><span className="sm:hidden">EN</span></> : "中文"}
              </button>
            )}
            <Link href="/settings" prefetch={false} aria-label={t("settings")} aria-current={pathname === "/settings" ? "page" : undefined}
              title={needsConfig ? t("configReminder") : t("settings")}
              className="relative grid size-9 place-items-center rounded-lg text-zinc-300 hover:bg-white/5 hover:text-white aria-[current=page]:text-gold">
              <Settings className="size-[19px]" />
              {needsConfig && <span className="absolute right-1.5 top-1.5 size-2 rounded-full border border-[#101215] bg-gold" />}
            </Link>
          </div>
        </div>
        {(detail || pathname === "/diagnostics" || (hydrated && nativeAnalysis) || executionTask || queuedTasks.length > 0) && (
          <div className="border-t border-white/[0.06]">
            <div className="workspace-container flex min-h-10 flex-wrap items-center gap-2 py-1.5 text-xs">
              {(detail || pathname === "/diagnostics") && (
                <Link href="/" className="mr-auto inline-flex items-center gap-2 py-1 text-zinc-400 hover:text-white" aria-label={t("backToList")}>
                  <ArrowLeft className="size-4" />{t("workspace")}<span className="text-zinc-600">/</span>
                  <span className="text-zinc-200">{pageTitle(pathname, language)}</span>
                </Link>
              )}
              {hydrated && nativeAnalysis && <button id={NATIVE_ANALYSIS_STATUS_ID} type="button" aria-label={t("showAnalysisRecovery")} aria-controls={NATIVE_ANALYSIS_CONTROLS_ID} aria-expanded={nativeAnalysisPanelOpen} onClick={showNativeAnalysis} className="rounded-md border border-amber-800/70 px-3 py-1.5 text-amber-200 hover:border-amber-600">{t("analysisQueuePaused")}</button>}
              {executionTask && status && <Link prefetch={false} href={taskDetailHref(executionTask.id)} className="truncate rounded-md bg-white/5 px-3 py-1.5 text-gold hover:bg-white/10">{t(status)} {executionTask.ticker}</Link>}
              {queuedTasks.length > 0 && <Link href="/" className="rounded-md bg-white/5 px-3 py-1.5 text-zinc-300 hover:bg-white/10">{t("queuedCount", { count: queuedTasks.length })}</Link>}
            </div>
          </div>
        )}
      </header>
      <main className={clsx("min-w-0", detail ? "flex w-full flex-1 flex-col" : "workspace-container py-5 md:py-7")}>
        {needsConfig && (pathname === "/tasks/new" || (detail && getTask(activeTaskId)?.origin === "analysis" && executionTask?.id !== activeTaskId)) && (
          <div className={clsx("flex items-center justify-between gap-3 rounded-xl border border-gold/20 bg-gold/5 px-4 py-3 text-[13px] text-amber-100", detail ? "mx-4 mt-4 lg:mx-6" : "mb-5")}>
            <span>{t("configReminder")}</span>
            <Link href="/settings" className="shrink-0 font-medium text-gold hover:underline">{zh ? "配置模型" : "Set up model"}</Link>
          </div>
        )}
        {notice && (
          <div className={clsx("surface flex items-center justify-between gap-3 px-4 py-2 text-sm text-zinc-200", detail ? "mx-4 mt-3 lg:mx-6" : "mb-4")}>
            <span className="break-words">{notice}</span>
            <button type="button" aria-label={t("dismiss")} onClick={() => setNotice("")} className="p-1.5 text-zinc-400 hover:text-white"><X className="size-4" /></button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
