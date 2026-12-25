import { useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ensureOpen } from "../lib/db";

const RETRY_MS = [0, 300, 1200];

/** Wie `useLiveQuery`, aber ein Fehler in der Abfrage reißt nicht die
 *  ganze Ansicht mit: `useLiveQuery` wirft einen fehlgeschlagenen Query
 *  beim Rendern weiter, und auf iOS schlägt der erste Zugriff nach einer
 *  Pause im Hintergrund gern fehl. Hier wird die Verbindung neu geöffnet
 *  und die Abfrage wiederholt; klappt das nicht, bleibt es beim zuletzt
 *  gelesenen Wert — sonst sähe der Tag leer aus und man trüge doppelt
 *  ein. Der letzte Wert gilt nur für dieselbe Abfrage (`deps`). */
export function useLiveData<T>(
  querier: () => Promise<T>,
  deps: unknown[],
  initial: T,
): T {
  const last = useRef<{ key: string; value: T } | null>(null);
  const key = JSON.stringify(deps);

  const value = useLiveQuery(async () => {
    try {
      const result = await querier();
      last.current = { key, value: result };
      return result;
    } catch (error) {
      console.error("Abfrage fehlgeschlagen, Verbindung wird erneuert", error);
    }
    for (const delay of RETRY_MS) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      await ensureOpen();
      try {
        const result = await querier();
        last.current = { key, value: result };
        return result;
      } catch {
        // Nächster Versuch, danach der letzte bekannte Wert.
      }
    }
    return last.current?.key === key ? last.current.value : undefined;
  }, deps);

  return value === undefined ? initial : value;
}
