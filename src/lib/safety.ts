import { backupFileName, exportBackup } from "./backup";
import { daysBetween, toDateKey } from "./date";
import { db, saveSettings, type AppDatabase } from "./db";
import type { Settings } from "./types";

/** So oft soll eine Sicherung sein, und so lange schweigt „Später". */
export const BACKUP_EVERY_DAYS = 14;
export const SNOOZE_DAYS = 3;
const DAY_MS = 86_400_000;

/** Bittet das Gerät, die Daten bei Platzmangel nicht zu löschen. Das
 *  entscheidet der Browser allein; ein Nein ist kein Fehler. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Tage seit der letzten Sicherung, ersatzweise seit dem ersten Eintrag.
 *  `null`, wenn es noch nichts zu sichern gibt. */
export function daysWithoutBackup(
  settings: Pick<Settings, "lastBackupAt">,
  firstEntry: string | undefined,
  now: number = Date.now(),
): number | null {
  if (firstEntry === undefined) return null;
  const since =
    settings.lastBackupAt === undefined
      ? firstEntry
      : toDateKey(new Date(settings.lastBackupAt));
  return Math.max(0, daysBetween(since, toDateKey(new Date(now))));
}

export function isBackupDue(
  settings: Pick<Settings, "lastBackupAt" | "backupSnoozedUntil">,
  firstEntry: string | undefined,
  now: number = Date.now(),
): boolean {
  if ((settings.backupSnoozedUntil ?? 0) > now) return false;
  const days = daysWithoutBackup(settings, firstEntry, now);
  return days !== null && days >= BACKUP_EVERY_DAYS;
}

export async function firstEntryDate(
  database: AppDatabase = db,
): Promise<string | undefined> {
  return (await database.entries.orderBy("date").first())?.date;
}

export function snoozeBackup(now: number = Date.now()): Promise<void> {
  return saveSettings({ backupSnoozedUntil: now + SNOOZE_DAYS * DAY_MS });
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Nicht sofort freigeben: iOS liest die Datei erst nach dem Tipp.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Sichert alles in eine Datei. Auf dem iPhone öffnet sich das
 *  Teilen-Menü („In Dateien sichern"), sonst wird heruntergeladen.
 *  Liefert `false`, wenn das Teilen abgebrochen wurde — dann zählt es
 *  nicht als Sicherung. */
export async function saveBackup(): Promise<boolean> {
  const backup = await exportBackup();
  const file = new File([JSON.stringify(backup, null, 2)], backupFileName(), {
    type: "application/json",
  });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as { name?: string } | null)?.name === "AbortError")
        return false;
      download(file);
    }
  } else {
    download(file);
  }
  await saveSettings({ lastBackupAt: Date.now() });
  return true;
}
