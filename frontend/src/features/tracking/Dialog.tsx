import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useModalDialog } from "@/components/task-center/components/useModalDialog";
import type { Text } from "./types";
export type ModalProps = { t: Text; close: () => void };
export function Dialog({
  title,
  children,
  t,
  close,
  busy = false,
}: ModalProps & { title: string; children: ReactNode; busy?: boolean }) {
  const ref = useModalDialog();
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="surface m-auto max-h-[90dvh] w-[min(520px,94vw)] p-0 text-zinc-100 backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          type="button"
          disabled={busy}
          aria-label={t("关闭", "Close")}
          className="grid size-8 place-items-center text-zinc-400 hover:text-white"
          onClick={close}
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="p-6 text-sm">{children}</div>
    </dialog>
  );
}
