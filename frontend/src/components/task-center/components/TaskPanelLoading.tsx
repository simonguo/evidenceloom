import { Loader2 } from "lucide-react";

export function TaskPanelLoading({ label }: { label: string }) {
  return <div role="status" className="flex min-h-48 items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-6 text-sm text-zinc-400">
    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
    {label}
  </div>;
}
