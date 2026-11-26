import { SecretField } from "@/components/task-center/components/SecretField";

type CredentialFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  showLabel: string;
  hideLabel: string;
  configured: boolean;
  configuredLabel: string;
  deleteLabel: string;
  onDelete: () => Promise<void>;
  migration?: {
    label: string;
    hint: string;
    feedback?: string;
    disabled: boolean;
    onClick: () => void;
  };
};

export function CredentialField({
  configured,
  configuredLabel,
  deleteLabel,
  onDelete,
  migration,
  ...fieldProps
}: CredentialFieldProps) {
  return (
    <div className="space-y-2">
      <SecretField {...fieldProps} />
      {configured && !fieldProps.value && (
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-emerald-300">{configuredLabel}</span>
          <button
            type="button"
            onClick={() => void onDelete()}
            className="text-zinc-500 transition hover:text-rose-300"
          >
            {deleteLabel}
          </button>
        </div>
      )}
      {migration && !configured && !fieldProps.value && (
        <div className="space-y-1 text-xs text-zinc-400">
          <button
            type="button"
            disabled={migration.disabled}
            onClick={migration.onClick}
            className="font-medium text-sky-300 hover:underline disabled:opacity-50"
          >
            {migration.label}
          </button>
          <p>{migration.hint}</p>
        </div>
      )}
      {migration?.feedback && <p role="status" className="text-xs text-zinc-300">{migration.feedback}</p>}
    </div>
  );
}
