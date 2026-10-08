"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type ReadingState = { identity: unknown; opened: ReadonlySet<string> };
type ReadingSession = ReadingState & { change: (key: string, open: boolean) => void };
const ReadingContext = createContext<ReadingSession | undefined>(undefined);
const empty: ReadonlySet<string> = new Set();

/** Retain small reading preferences while the report's tools replace its DOM. */
export function ReportReadingSession({ identity, children }: { identity: unknown; children: ReactNode }) {
  const current = useRef(identity);
  current.current = identity;
  const [stored, setStored] = useState<ReadingState>({ identity, opened: empty });
  if (stored.identity !== identity) setStored({ identity, opened: empty });
  const opened = stored.identity === identity ? stored.opened : empty;
  const change = useCallback((key: string, open: boolean) => {
    // Ignore queued disclosure events belonging to a version already left.
    if (current.current !== identity) return;
    setStored(previous => {
      const values = previous.identity === identity ? previous.opened : empty;
      if (values.has(key) === open) return previous;
      const next = new Set(values);
      if (open) next.add(key); else next.delete(key);
      return { identity, opened: next };
    });
  }, [identity]);
  const value = useMemo(() => ({ identity, opened, change }), [identity, opened, change]);
  return <ReadingContext.Provider value={value}>{children}</ReadingContext.Provider>;
}

export function useReportDisclosure(key: string, identity: unknown) {
  const session = useContext(ReadingContext);
  const [local, setLocal] = useState<{ identity: unknown; open: boolean }>();
  const shared = session?.identity === identity ? session : undefined;
  const open = shared ? shared.opened.has(key) : local?.identity === identity && local?.open;
  const change = shared?.change;
  const onChange = useCallback((next: boolean) => {
    if (change) change(key, next);
    else setLocal({ identity, open: next });
  }, [change, key, identity]);
  return useMemo(() => ({ expanded: Boolean(open), onChange }), [open, onChange]);
}
