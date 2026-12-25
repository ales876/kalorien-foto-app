import { beforeEach, describe, expect, it } from "vitest";
import { entryFingerprint, exportBackup, importBackup } from "./backup";
import {
  createDatabase,
  getSettings,
  saveSettings,
  type AppDatabase,
} from "./db";

const validEntry = {
  date: "2026-09-01",
  meal: "fruehstueck",
  name: "Skyr",
  grams: 250,
  kcalPer100g: 63,
  proteinPer100g: 11,
  carbsPer100g: 4,
  fatPer100g: 0.2,
  source: "search",
};

describe("importBackup", () => {
  let db: AppDatabase;

  beforeEach(() => {
    db = createDatabase(`test-${Math.random()}`);
  });

  it("lehnt Unlesbares ab", async () => {
    await expect(importBackup("{", db)).rejects.toThrow("kein gültiges JSON");
    await expect(importBackup("[]", db)).rejects.toThrow("Format");
    await expect(importBackup('{"entries":[]}', db)).rejects.toThrow(
      "keine verwertbaren Daten",
    );
  });

  it("importiert, überspringt Dubletten und verwirft kaputte Datensätze", async () => {
    const file = JSON.stringify({
      entries: [validEntry, { ...validEntry, id: 999 }, { name: "ohne Datum" }],
      measurements: [
        { date: "2026-09-01", weightKg: 74.5 },
        { date: "2026-09-01" },
      ],
      activities: [{ date: "2026-09-01", kcal: 624 }],
    });
    const result = await importBackup(file, db);
    expect(result).toEqual({
      entries: 1,
      measurements: 1,
      activities: 1,
      skipped: 1,
      invalid: 2,
      settings: false,
    });

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.id).not.toBe(999);

    // Ein zweiter Import verdoppelt nichts.
    const again = await importBackup(file, db);
    expect(again.entries).toBe(0);
    expect(again.skipped).toBe(2);
    expect(await db.measurements.count()).toBe(1);
    expect(await db.activities.count()).toBe(1);
  });

  it("ersetzt eine übernommene Tagessumme desselben Tages statt sie zu addieren", async () => {
    const daySum = {
      ...validEntry,
      name: "Tagessumme (Import)",
      source: "import",
      kcalPer100g: 780,
    };
    await importBackup(JSON.stringify({ entries: [daySum] }), db);
    const result = await importBackup(
      JSON.stringify({ entries: [{ ...daySum, kcalPer100g: 1702 }] }),
      db,
    );
    expect(result.entries).toBe(1);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.kcalPer100g).toBe(1702);
  });

  it("nimmt Altformate ohne activities-Feld", async () => {
    const result = await importBackup(
      JSON.stringify({
        version: "1.0.0",
        entries: [validEntry],
        measurements: [],
      }),
      db,
    );
    expect(result.entries).toBe(1);
  });
});

describe("exportBackup", () => {
  it("enthält alle Tabellen", async () => {
    const db = createDatabase(`test-${Math.random()}`);
    await db.entries.add({
      ...validEntry,
      meal: "snack",
      source: "manual",
      timestamp: 1,
    });
    const backup = await exportBackup(db);
    expect(backup.entries).toHaveLength(1);
    expect(backup.measurements).toEqual([]);
    expect(backup.activities).toEqual([]);
    expect(backup.version).toBeTypeOf("string");
  });
});

describe("Sicherung und Rückspielen", () => {
  const morning = new Date("2026-12-20T08:00:00").getTime();
  const afternoon = new Date("2026-12-20T15:00:00").getTime();
  const coffee = {
    ...validEntry,
    date: "2026-12-20",
    name: "Cappuccino",
    meal: "fruehstueck",
    source: "manual",
  } as const;

  async function filled() {
    const db = createDatabase(`test-${Math.random()}`);
    await db.entries.bulkAdd([
      { ...coffee, timestamp: morning },
      { ...coffee, meal: "snack", timestamp: afternoon },
    ]);
    await db.measurements.add({
      date: "2026-12-20",
      weightKg: 81.4,
      timestamp: morning,
    });
    await db.activities.add({
      date: "2026-12-20",
      kcal: 310,
      timestamp: afternoon,
    });
    await saveSettings({ kcalGoal: 1800, heightCm: 185, apiKey: "geheim" }, db);
    return db;
  }

  it("bringt alles auf ein leeres Gerät, auch zwei gleiche Kaffees", async () => {
    const file = JSON.stringify(await exportBackup(await filled()));
    expect(file).not.toContain("geheim");

    const fresh = createDatabase(`test-${Math.random()}`);
    const result = await importBackup(file, fresh);
    expect(result).toMatchObject({ entries: 2, skipped: 0, settings: true });
    expect((await fresh.entries.toArray()).map((e) => e.timestamp)).toEqual([
      morning,
      afternoon,
    ]);
    expect((await fresh.measurements.toArray())[0]?.timestamp).toBe(morning);
    expect((await fresh.activities.toArray())[0]?.timestamp).toBe(afternoon);
    expect(await getSettings(fresh)).toMatchObject({
      kcalGoal: 1800,
      heightCm: 185,
      apiKey: "",
    });

    // Noch einmal einspielen ändert nichts.
    expect(await importBackup(file, fresh)).toMatchObject({
      entries: 0,
      skipped: 2,
      settings: false,
    });
  });

  it("ergänzt genau den fehlenden von zwei gleichen", async () => {
    const db = await filled();
    const file = JSON.stringify(await exportBackup(db));
    const first = await db.entries.toCollection().first();
    await db.entries.delete(first?.id ?? 0);
    expect((await importBackup(file, db)).entries).toBe(1);
    expect((await db.entries.toArray()).map((e) => e.timestamp).sort()).toEqual(
      [morning, afternoon],
    );
  });

  it("lässt eigene Ziele stehen", async () => {
    const file = JSON.stringify(await exportBackup(await filled()));
    const db = createDatabase(`test-${Math.random()}`);
    await saveSettings({ kcalGoal: 2100 }, db);
    await importBackup(file, db);
    const settings = await getSettings(db);
    expect(settings.kcalGoal).toBe(2100);
    expect(settings.heightCm).toBe(185);
  });
});

describe("entryFingerprint", () => {
  it("ignoriert die ID", () => {
    expect(
      entryFingerprint({
        date: "2026-09-01",
        name: "Skyr",
        grams: 250,
        kcalPer100g: 63,
      }),
    ).toBe("2026-09-01|Skyr|250|63");
  });
});
