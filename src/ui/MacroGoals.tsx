import { formatNumber } from "../lib/format";
import type { Totals } from "../lib/nutrition";

const MACROS = [
  { key: "protein", label: "Proteine", color: "var(--protein)" },
  { key: "carbs", label: "Kohlenhydrate", color: "var(--carbs)" },
  { key: "fat", label: "Fett", color: "var(--fat)" },
] as const;

export interface MacroGoalValues {
  protein: number;
  carbs: number;
  fat: number;
}

/** Makros als Fortschritt gegen die Tagesziele: je Nährstoff eine Karte
 *  mit Name, Zahl und Balken. Über dem Ziel färbt er sich rot —
 *  außer bei Protein, dort ist mehr kein Fehler. */
export function MacroGoals({
  totals,
  goals,
}: {
  totals: Totals;
  goals: MacroGoalValues;
}) {
  return (
    <div className="macro-goals">
      {MACROS.map((macro) => {
        const value = totals[macro.key];
        const goal = goals[macro.key];
        const ratio = goal > 0 ? value / goal : 0;
        return (
          <div
            className="macro-goal"
            key={macro.key}
            data-over={macro.key !== "protein" && ratio > 1.05}
          >
            <span className="macro-goal-label" aria-hidden="true">
              {macro.label}
            </span>
            <span className="macro-goal-value">
              <b>{formatNumber(value)}</b> / {formatNumber(goal)} g
            </span>
            <div
              className="macro-track"
              role="progressbar"
              aria-label={macro.label}
              aria-valuenow={Math.round(value)}
              aria-valuemin={0}
              aria-valuemax={goal}
            >
              <div
                className="macro-fill"
                style={{
                  width: `${Math.min(ratio, 1) * 100}%`,
                  background: macro.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
