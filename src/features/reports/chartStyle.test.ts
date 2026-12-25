import { describe, expect, it } from "vitest";
import { roundTicks } from "./chartStyle";

describe("roundTicks", () => {
  it("nimmt die feinste Teilung mit höchstens fünf Werten", () => {
    expect(roundTicks([0, 2500], [500, 1000, 2000])).toEqual([0, 1000, 2000]);
    expect(roundTicks([0, 1750], [500, 1000, 2000])).toEqual([
      0, 500, 1000, 1500,
    ]);
    expect(roundTicks([80.5, 84], [0.5, 1, 2, 5])).toEqual([81, 82, 83, 84]);
  });

  it("bleibt bei sehr weiter Spanne bei der gröbsten Teilung", () => {
    expect(roundTicks([0, 30], [1, 5])).toHaveLength(7);
  });
});
