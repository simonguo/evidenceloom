"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type ReadingState = { identity: unknown; scope?: unknown; opened: ReadonlySet<string> };
type ReadingSession = ReadingState & { change: (key: string, open: boolean) => void };
const ReadingContext = createContext<ReadingSession | undefined>(undefined);
const empty: ReadonlySet<string> = new Set();

type SessionProps = { identity: unknown; scope?: unknown; children: ReactNode };

/** Reuse a task-owned session when lazy report views remount inside it. */
export function ReportReadingSession(props: SessionProps) {
  const parent = useContext(ReadingContext);
  if (parent && parent.identity === props.identity && (props.scope === undefined || parent.scope === props.scope)) return props.children;
  return <LocalReadingSession {...props} />;
}

function LocalReadingSession({ identity, scope, children }: SessionProps) {
  const current = useRef({ identity, scope });
  if (current.current.identity !== identity || current.current.scope !== scope) current.current = { identity, scope };
  const generation = current.current;
  const [stored, setStored] = useState<ReadingState>({ identity, scope, opened: empty });
  const matches = stored.identity === identity && stored.scope === scope;
  if (!matches) setStored({ identity, scope, opened: empty });
  const opened = matches ? stored.opened : empty;
  const change = useCallback((key: string, open: boolean) => {
    // Ignore queued disclosure events belonging to a version already left.
    if (current.current !== generation) return;
    setStored(previous => {
      const values = previous.identity === identity && previous.scope === scope ? previous.opened : empty;
      if (values.has(key) === open) return previous;
      const next = new Set(values);
      if (open) next.add(key); else next.delete(key);
      return { identity, scope, opened: next };
    });
  }, [identity, scope, generation]);
  const value = useMemo(() => ({ identity, scope, opened, change }), [identity, scope, opened, change]);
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
