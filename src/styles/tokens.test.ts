import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../lib/color";

const css = readFileSync("src/styles/tokens.css", "utf-8");
const [lightCss = "", darkCss = ""] = css.split(
  "@media (prefers-color-scheme: dark)",
);

function tokens(source: string): Map<string, string> {
  return new Map(
    [...source.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [
      m[1] ?? "",
      m[2] ?? "",
    ]),
  );
}

const light = tokens(lightCss);
const dark = new Map([...light, ...tokens(darkCss)]);

/** Schrift auf Fläche: jede Kombination, die in der App vorkommt. */
const grounds = [
  "bg",
  "surface",
  "hero-today",
  "hero-reports",
  "hero-more",
  "yellow-soft",
  "peach-soft",
  "mint-soft",
  "lilac-soft",
  "rose-soft",
  "sky-soft",
];
const tones = ["yellow", "peach", "mint", "lilac", "rose", "sky"];
const pairs: [string, string][] = [
  ...grounds.flatMap((ground): [string, string][] => [
    ["ink", ground],
    ["ink-secondary", ground],
  ]),
  ...tones.map((tone): [string, string] => ["on-tone", tone]),
  ["on-accent", "accent"],
  ["accent-ink", "bg"],
  ["ink-tertiary", "bg"],
  ["ink-tertiary", "surface"],
  ["danger", "bg"],
  ["danger", "surface"],
  ["notice-error-ink", "notice-error-bg"],
  ["notice-info-ink", "notice-info-bg"],
  ["notice-success-ink", "notice-success-bg"],
];

describe.each([
  ["hell", light],
  ["dunkel", dark],
])("Kontraste %s", (_name, colors) => {
  it.each(pairs)("%s auf %s erreicht WCAG AA", (text, ground) => {
    const a = colors.get(text);
    const b = colors.get(ground);
    if (!a || !b) throw new Error(`Farbe fehlt: ${text} oder ${ground}`);
    expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(4.5);
  });
});
