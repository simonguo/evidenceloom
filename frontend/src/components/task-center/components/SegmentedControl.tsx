import clsx from "clsx";

export function SegmentedControl({ items, value, onChange }: { items: Array<{ key: string; label: string }>; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="inline-flex min-w-max rounded-xl border border-white/10 bg-[#14171b] p-1">
          {items.map((item) => {
            const active = item.key === value;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(item.key)}
                className={clsx(
                  "whitespace-nowrap rounded-md px-3 sm:px-5 py-2 text-sm font-medium transition",
                  active ? "bg-gold/10 text-gold shadow-sm" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
