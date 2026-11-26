"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

/** Manual activation keeps arrow navigation independent of lazy panel loading. */
export function TaskViewTabs({ items, value, label, onChange, children }: {
  items: Array<{ key: string; label: string }>;
  value: string;
  label: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const prefix = useId();
  const controls = useRef(new Map<string, HTMLButtonElement>());
  const [focus, setFocus] = useState({ selection: value, key: value });
  const focusKey = focus.selection === value && items.some(item => item.key === focus.key) ? focus.key : value;
  return <>
    <div className="overflow-x-auto border-b border-zinc-800 px-4 lg:px-6">
      <div role="tablist" aria-label={label} className="inline-flex min-w-max gap-5"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocus({ selection: value, key: value });
        }}>
        {items.map((item, index) => <button key={item.key} type="button" role="tab"
          id={`${prefix}-tab-${item.key}`} aria-controls={`${prefix}-panel-${item.key}`}
          aria-selected={item.key === value} tabIndex={item.key === focusKey ? 0 : -1}
          ref={(node) => { if (node) controls.current.set(item.key, node); else controls.current.delete(item.key); }}
          onFocus={() => setFocus({ selection: value, key: item.key })}
          onClick={() => onChange(item.key)}
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (!event.repeat) onChange(item.key);
              return;
            }
            const target = event.key === "ArrowRight" ? (index + 1) % items.length
              : event.key === "ArrowLeft" ? (index + items.length - 1) % items.length
                : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : undefined;
            if (target === undefined) return;
            event.preventDefault(); controls.current.get(items[target].key)?.focus();
          }}
          className={clsx("whitespace-nowrap border-b-2 px-0.5 pb-2.5 pt-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400",
            item.key === value ? "border-sky-300 text-zinc-100" : "border-transparent text-zinc-400 hover:text-zinc-100")}>
          {item.label}
        </button>)}
      </div>
    </div>
    {items.map(item => <div key={item.key} role="tabpanel" id={`${prefix}-panel-${item.key}`}
      aria-labelledby={`${prefix}-tab-${item.key}`} hidden={item.key !== value} tabIndex={0}
      className={clsx("min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400", item.key === value && "flex flex-1 flex-col")}>
      {item.key === value ? children : null}
    </div>)}
  </>;
}
