import { parseNonNegative, toInputValue } from "./format";

/** Schrittweite passend zur Menge: Nüsse in 5 g, Nudeln in 10 g,
 *  Suppe in 25 g. */
export function stepFor(value: number): number {
  if (value < 50) return 5;
  if (value < 300) return 10;
  return 25;
}

/** Einen Schritt weiter, auf glatte Werte: 135 → 140, 135 → 130. */
export function stepValue(raw: string, direction: 1 | -1): string {
  const value = parseNonNegative(raw) ?? 0;
  const step = stepFor(direction === 1 ? value : value - 0.001);
  const next =
    direction === 1
      ? (Math.floor(value / step) + 1) * step
      : (Math.ceil(value / step) - 1) * step;
  return toInputValue(Math.max(0, next));
}
