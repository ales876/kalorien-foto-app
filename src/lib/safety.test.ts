import { afterEach, describe, expect, it, vi } from "vitest";
import { getSettings } from "./db";
import { daysWithoutBackup, isBackupDue, saveBackup } from "./safety";

const at = (day: string) => new Date(`${day}T12:00:00`).getTime();

describe("isBackupDue", () => {
  const now = at("2026-12-25");

  it("schweigt ohne Einträge und in den ersten zwei Wochen", () => {
    expect(isBackupDue({}, undefined, now)).toBe(false);
    expect(isBackupDue({}, "2026-12-12", now)).toBe(false);
    expect(isBackupDue({}, "2026-12-11", now)).toBe(true);
  });

  it("zählt ab der letzten Sicherung und achtet auf „Später“", () => {
    const old = { lastBackupAt: at("2026-12-01") };
    expect(daysWithoutBackup(old, "2026-09-01", now)).toBe(24);
    expect(isBackupDue(old, "2026-09-01", now)).toBe(true);
    expect(
      isBackupDue(
        { ...old, backupSnoozedUntil: at("2026-12-26") },
        "2026-09-01",
        now,
      ),
    ).toBe(false);
    expect(
      isBackupDue({ lastBackupAt: at("2026-12-20") }, "2026-09-01", now),
    ).toBe(false);
  });
});

describe("saveBackup", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("zählt ein abgebrochenes Teilen nicht als Sicherung", async () => {
    const share = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("weg", "AbortError"))
      .mockResolvedValueOnce(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });

    expect(await saveBackup()).toBe(false);
    expect((await getSettings()).lastBackupAt).toBeUndefined();
    expect(await saveBackup()).toBe(true);
    expect((await getSettings()).lastBackupAt).toBeTypeOf("number");
  });
});
