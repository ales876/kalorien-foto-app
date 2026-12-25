import { stepValue } from "../lib/stepper";
import type { Unit } from "../lib/types";
import { IconMinus, IconPlus } from "./icons";
import { NumberField } from "./NumberField";

/** Menge mit Minus und Plus: die häufigste Korrektur geht so ohne
 *  Tastatur, die den halben Dialog verdeckt. */
export function AmountField({
  id,
  label,
  unit,
  value,
  onChange,
}: {
  id?: string;
  /** Für die Sprachausgabe, wenn kein sichtbares Label darauf zeigt. */
  label?: string;
  unit: Unit;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="amount">
      <button
        type="button"
        className="amount-btn"
        aria-label="Weniger"
        onClick={() => onChange(stepValue(value, -1))}
      >
        <IconMinus size={18} />
      </button>
      <span className="amount-value">
        <NumberField
          id={id}
          className="amount-input"
          aria-label={label}
          value={value}
          onChange={onChange}
          onFocus={(event) => event.currentTarget.select()}
        />
        <span className="amount-unit">{unit}</span>
      </span>
      <button
        type="button"
        className="amount-btn"
        aria-label="Mehr"
        onClick={() => onChange(stepValue(value, 1))}
      >
        <IconPlus size={18} />
      </button>
    </div>
  );
}
