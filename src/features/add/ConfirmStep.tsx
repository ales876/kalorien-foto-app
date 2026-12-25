import { useState } from "react";
import { addEntries } from "../../lib/db";
import { formatNumber, parseNonNegative, toInputValue } from "../../lib/format";
import {
  candidateToEntry,
  candidateUnit,
  guessMeal,
  kcalFor,
} from "../../lib/nutrition";
import {
  MEALS,
  mealLabel,
  type Meal,
  type NutritionCandidate,
} from "../../lib/types";
import { Notice } from "../../ui/Notice";
import { Segmented } from "../../ui/Segmented";
import { messageOf } from "../../lib/errors";
import { AmountField } from "../../ui/AmountField";

/** Anteile der vorgeschlagenen Menge. */
const PORTIONS = [
  { factor: 0.5, label: "½" },
  { factor: 1, label: "1" },
  { factor: 1.5, label: "1½" },
  { factor: 2, label: "2" },
];

/** Letzter Schritt jeder Erfassung: Mahlzeit wählen (nach Uhrzeit
 *  vorbelegt), Gramm justieren, speichern. Gilt für alle Wege — auch für
 *  mehrere Kandidaten auf einmal (Foto, Mehrfachauswahl in der Suche). */
export function ConfirmStep({
  candidates,
  date,
  notes,
  onSaved,
}: {
  candidates: NutritionCandidate[];
  date: string;
  notes?: string;
  onSaved: () => void;
}) {
  const [meal, setMeal] = useState<Meal>(guessMeal());
  // Als Text, damit das Feld leer sein darf, ohne dass eine 0 hineinspringt.
  const [grams, setGrams] = useState<string[]>(
    candidates.map((c) => toInputValue(c.suggestedGrams)),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const gramsAt = (index: number) => parseNonNegative(grams[index] ?? "") ?? 0;
  const totalKcal = candidates.reduce(
    (sum, candidate, index) =>
      sum + kcalFor(candidate.kcalPer100g, gramsAt(index)),
    0,
  );
  // Auf 0 gesetzte Zeilen werden nicht gespeichert, also auch nicht gezählt.
  const count = candidates.filter((_, index) => gramsAt(index) > 0).length;
  const nothing = count === 0;

  function setGramsAt(index: number, value: string) {
    setGrams((current) => current.map((g, i) => (i === index ? value : g)));
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      await addEntries(
        candidates
          .map((candidate, index) => [candidate, gramsAt(index)] as const)
          .filter(([, g]) => g > 0)
          .map(([candidate, g]) => candidateToEntry(candidate, meal, g, date)),
      );
      onSaved();
    } catch (err) {
      setError(messageOf(err, "Speichern fehlgeschlagen."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="field">
        <span className="field-label">Mahlzeit</span>
        <Segmented
          label="Mahlzeit"
          options={MEALS.map((m) => ({ value: m.id, label: m.label }))}
          value={meal}
          onChange={setMeal}
        />
      </div>

      <div className="confirm-list">
        {candidates.map((candidate, index) => {
          const unit = candidateUnit(candidate);
          return (
            <div
              className="confirm-item"
              key={`${candidate.name}-${index}`}
              data-off={gramsAt(index) === 0}
            >
              <div className="confirm-head">
                <div className="row-main">
                  <div className="entry-title">{candidate.name}</div>
                  <div className="row-sub">
                    {candidate.brand ? `${candidate.brand} · ` : ""}
                    {formatNumber(candidate.kcalPer100g)} kcal / 100 {unit}
                    {candidate.confidence && (
                      <span
                        className={`badge badge-${candidate.confidence} confirm-badge`}
                      >
                        Schätzung: {candidate.confidence}
                      </span>
                    )}
                  </div>
                </div>
                <span className="confirm-kcal">
                  {formatNumber(kcalFor(candidate.kcalPer100g, gramsAt(index)))}{" "}
                  kcal
                </span>
              </div>
              <AmountField
                label={`Menge ${candidate.name}`}
                unit={unit}
                value={grams[index] ?? ""}
                onChange={(value) => setGramsAt(index, value)}
              />
              {candidates.length === 1 && (
                <div className="portions" role="group" aria-label="Portion">
                  {PORTIONS.map(({ factor, label }) => {
                    const amount = Math.round(
                      candidate.suggestedGrams * factor,
                    );
                    return (
                      <button
                        type="button"
                        key={factor}
                        className="portion"
                        aria-pressed={gramsAt(index) === amount}
                        onClick={() => setGramsAt(index, toInputValue(amount))}
                      >
                        <b>{label}</b>
                        <span>
                          {formatNumber(amount)} {unit}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {notes && <Notice kind="info">{notes}</Notice>}
      {error && <Notice>{error}</Notice>}

      <button
        type="button"
        className="btn"
        onClick={save}
        disabled={saving || nothing}
      >
        {saving
          ? "Speichern …"
          : count > 1
            ? `${count} Einträge, ${formatNumber(totalKcal)} kcal zu ${mealLabel(meal)} hinzufügen`
            : `${formatNumber(totalKcal)} kcal zu ${mealLabel(meal)} hinzufügen`}
      </button>
    </>
  );
}
