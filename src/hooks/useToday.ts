import { useEffect, useState } from "react";
import { shiftDays, fromDateKey, toDateKey } from "../lib/date";

/** Der heutige Tag, auch wenn die App über Nacht offen bleibt. iOS hält
 *  eine Home-Bildschirm-App im Speicher; ohne das hier stünde morgens
 *  noch „Heute" über dem Vortag. Geprüft wird um Mitternacht und bei
 *  jeder Rückkehr in den Vordergrund, weil Zeitgeber dort nicht laufen. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey());

  useEffect(() => {
    const check = () => setToday(toDateKey());
    const midnight = fromDateKey(shiftDays(today, 1)).getTime();
    const timer = window.setTimeout(
      check,
      Math.max(midnight - Date.now(), 0) + 500,
    );
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [today]);

  return today;
}
