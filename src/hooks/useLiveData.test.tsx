import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { db } from "../lib/db";
import type { FoodEntry } from "../lib/types";
import { useLiveData } from "./useLiveData";

const entry: FoodEntry = {
  date: "2026-12-20",
  timestamp: 1,
  meal: "snack",
  name: "Apfel",
  grams: 100,
  kcalPer100g: 52,
  proteinPer100g: 0,
  carbsPer100g: 0,
  fatPer100g: 0,
  source: "manual",
};

it("zeigt nach einem Lesefehler den letzten Stand statt einer leeren Liste", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  let failures = 0;
  let broken = false;
  function List() {
    const items = useLiveData<FoodEntry[]>(
      async () => {
        const result = await db.entries.toArray();
        if (broken) {
          failures++;
          throw new Error("Verbindung weg");
        }
        return result;
      },
      [],
      [],
    );
    return <p>{items.length}</p>;
  }

  await db.entries.add({ ...entry });
  const { container } = render(<List />);
  await waitFor(() => expect(container.textContent).toBe("1"));

  broken = true;
  await act(async () => {
    await db.entries.add({ ...entry });
  });
  await waitFor(() => expect(failures).toBe(4), { timeout: 4000 });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
  expect(container.textContent).toBe("1");
});
