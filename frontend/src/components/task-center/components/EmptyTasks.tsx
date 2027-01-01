import Link from "next/link";
import { Files, Plus } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { useTaskCenter } from "../context";

export function EmptyTasks() {
  const { settings } = useTaskCenter();
  const zh = settings.systemLanguage === "zh";
  const t = createTranslator(settings.systemLanguage);
  return (
    <div className="surface flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6">
      <span className="grid size-10 place-items-center rounded-xl bg-white/5 text-zinc-400"><Files className="size-5" /></span>
      <div className="min-w-40 flex-1">
        <div className="text-sm font-medium text-zinc-200">{zh ? "暂无研究记录" : "No research yet"}</div>
        <p className="mt-1 text-[13px] leading-5 text-zinc-400">{zh ? "开始研究后，可在这里跟踪进度、回看结论和风险。" : "Start a study to track progress, revisit conclusions and review risks here."}</p>
      </div>
      <Link href="/tasks/new" prefetch={false} className="vercel-button-secondary text-[13px]">
        <Plus className="size-4" />{t("newTask")}
      </Link>
    </div>
  );
}
