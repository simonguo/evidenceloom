import { useCallback, useEffect, useRef, useState } from "react";
import { trackingKey } from "./types";
import { loadBook, writeBook, type RecordSnapshot } from "./storage";
import { emptyBook } from "./model";
import type { Change } from "./types";

export function useBook(enabled: boolean) {
  const [book, setBook] = useState(emptyBook);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const generation = useRef(0);
  const saved = useRef<RecordSnapshot | null>(null);
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  const reload = useCallback(() => {
    const run = ++generation.current;
    saved.current = null;
    setBook(emptyBook());
    setPhase("loading");
    void loadBook().then(
      (result) => {
        if (run !== generation.current) return;
        saved.current = result;
        setBook(result.book);
        setPhase("ready");
      },
      () => {
        if (run === generation.current) setPhase("error");
      },
    );
  }, []);
  useEffect(() => {
    if (!enabled) return;
    reload();
    const onStorage = (event: StorageEvent) => {
      if (event.key === trackingKey || event.key === null) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("evidenceloom:cleared", reload);
    return () => {
      generation.current++;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("evidenceloom:cleared", reload);
    };
  }, [enabled, reload]);
  const save = useCallback((change: Change): Promise<boolean> => {
    const run = generation.current;
    const work = tail.current
      .then(async () => {
        const last = saved.current;
        if (!last || run !== generation.current) return false;
        const next = change(last.book);
        if (next === last.book) return true;
        const revision = await writeBook(last.revision, next);
        if (run !== generation.current) return false;
        saved.current = { book: next, revision };
        setBook(next);
        return true;
      })
      .catch(() => {
        if (run === generation.current) {
          saved.current = null;
          setPhase("error");
        }
        return false;
      });
    tail.current = work;
    return work;
  }, []);
  return { book, save, phase, reload };
}
