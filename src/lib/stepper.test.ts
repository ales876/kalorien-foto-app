import { expect, it } from "vitest";
import { stepValue } from "./stepper";

it("geht in glatten Schritten, die zur Menge passen", () => {
  expect(stepValue("135", 1)).toBe("140");
  expect(stepValue("135", -1)).toBe("130");
  expect(stepValue("50", 1)).toBe("60");
  expect(stepValue("50", -1)).toBe("45");
  expect(stepValue("300", 1)).toBe("325");
  expect(stepValue("300", -1)).toBe("290");
  expect(stepValue("5", -1)).toBe("0");
  expect(stepValue("0", -1)).toBe("0");
  expect(stepValue("", 1)).toBe("5");
  expect(stepValue("12,5", 1)).toBe("15");
});
