import { z } from "zod";
import {
  db,
  getSettings,
  saveSettings,
  upsertActivity,
  upsertMeasurement,
  type AppDatabase,
} from "./db";
import {
  DEFAULT_SETTINGS,
  ENTRY_SOURCES,
  MEAL_IDS,
  type Activity,
  type BodyMeasurement,
  type FoodEntry,
  type Settings,
} from "./types";
import { APP_VERSION } from "../version";

/** Backup-Dateien sind fremde Eingabe: alles wird geprüft, unbekannte
 *  Felder werden verworfen, kaputte Datensätze übersprungen. */
const entrySchema = z.object({
  id: z.number().optional().catch(undefined),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timestamp: z.number().optional(),
  meal: z.enum(MEAL_IDS).catch("snack"),
  name: z.string().min(1),
  brand: z.string().optional(),
  grams: z.number().nonnegative(),
  kcalPer100g: z.number().nonnegative(),
  proteinPer100g: z.number().nonnegative().catch(0),
  carbsPer100g: z.number().nonnegative().catch(0),
  fatPer100g: z.number().nonnegative().catch(0),
  source: z.enum(ENTRY_SOURCES as [string, ...string[]]).catch("import"),
  barcode: z.string().optional(),
  thumb: z.string().optional(),
  unit: z.enum(["g", "ml"]).optional(),
});

const measurementSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    timestamp: z.number().optional().catch(undefined),
    weightKg: z.number().positive().optional(),
    waistCm: z.number().positive().optional(),
  })
  .refine((m) => m.weightKg !== undefined || m.waistCm !== undefined);

const activitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timestamp: z.number().optional().catch(undefined),
  kcal: z.number().nonnegative(),
});

const goal = z.number().nonnegative().optional().catch(undefined);

/** Ziele und Körperdaten. Der API-Key steht bewusst nicht in der Datei:
 *  sie landet in iCloud oder in einer Mail. */
const settingsSchema = z
  .object({
    kcalGoal: goal,
    proteinGoal: goal,
    carbsGoal: goal,
    fatGoal: goal,
    heightCm: z.number().positive().optional().catch(undefined),
    age: z.number().positive().optional().catch(undefined),
    sex: z.enum(["m", "w"]).optional().catch(undefined),
  })
  .optional()
  .catch(undefined);

const GOAL_KEYS = ["kcalGoal", "proteinGoal", "carbsGoal", "fatGoal"] as const;
const BODY_KEYS = ["heightCm", "age", "sex"] as const;

type BackupSettings = Pick<
  Settings,
  (typeof GOAL_KEYS)[number] | (typeof BODY_KEYS)[number]
>;

const backupSchema = z.object({
  version: z.string().optional(),
  exportedAt: z.string().optional().catch(undefined),
  settings: settingsSchema,
  entries: z.array(z.unknown()).default([]),
  measurements: z.array(z.unknown()).default([]),
  activities: z.array(z.unknown()).default([]),
});

export interface BackupFile {
  version: string;
  exportedAt: string;
  entries: FoodEntry[];
  measurements: BodyMeasurement[];
  activities: Activity[];
  settings: BackupSettings;
}

export interface ImportResult {
  entries: number;
  measurements: number;
  activities: number;
  skipped: number;
  invalid: number;
  /** Ziele oder Körperdaten aus der Datei übernommen. */
  settings: boolean;
}

export async function exportBackup(
  database: AppDatabase = db,
): Promise<BackupFile> {
  const [entries, measurements, activities, settings] = await Promise.all([
    database.entries.toArray(),
    database.measurements.toArray(),
    database.activities.toArray(),
    getSettings(database),
  ]);
  return {
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
    measurements,
    activities,
    settings: {
      kcalGoal: settings.kcalGoal,
      proteinGoal: settings.proteinGoal,
      carbsGoal: settings.carbsGoal,
      fatGoal: settings.fatGoal,
      heightCm: settings.heightCm,
      age: settings.age,
      sex: settings.sex,
    },
  };
}

export function backupFileName(date: Date = new Date()): string {
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `sunny-orbit-backup-${key}.json`;
}

/** Erkennt Dubletten unabhängig von der ID — ein zweimal eingespielter
 *  Import darf nichts verdoppeln. */
export function entryFingerprint(
  entry: Pick<FoodEntry, "date" | "name" | "grams" | "kcalPer100g">,
): string {
  return `${entry.date}|${entry.name}|${entry.grams}|${entry.kcalPer100g}`;
}

type ParsedEntry = z.infer<typeof entrySchema>;

/** Welche Einträge der Datei fehlen auf dem Gerät?
 *
 *  Zwei gleiche Kaffees am selben Tag sind zwei Einträge, derselbe Kaffee
 *  aus einem zweiten Import ist einer. Deshalb wird gezählt statt nur
 *  nachgesehen: Stehen in der Datei zwei und auf dem Gerät einer, fehlt
 *  genau einer. Innerhalb der Datei unterscheidet die ID, ersatzweise der
 *  Zeitstempel; Zeilen ohne beides gelten als dieselbe. */
export function missingEntries(
  fromFile: readonly ParsedEntry[],
  existing: readonly FoodEntry[],
): ParsedEntry[] {
  const stock = new Map<string, FoodEntry[]>();
  for (const entry of existing) {
    const key = entryFingerprint(entry);
    stock.set(key, [...(stock.get(key) ?? []), entry]);
  }

  const groups = new Map<string, Map<string, ParsedEntry>>();
  for (const entry of fromFile) {
    const key = entryFingerprint(entry);
    const group = groups.get(key) ?? new Map<string, ParsedEntry>();
    const token =
      entry.id !== undefined
        ? `id${entry.id}`
        : entry.timestamp !== undefined
          ? `t${entry.timestamp}`
          : "";
    if (!group.has(token)) group.set(token, entry);
    groups.set(key, group);
  }

  const missing: ParsedEntry[] = [];
  for (const [key, group] of groups) {
    if (group.size > 1) group.delete("");
    const present = stock.get(key) ?? [];
    const stamps = new Set(present.map((entry) => entry.timestamp));
    // Zeitgleiche zuerst abhaken: So fehlt am Ende der richtige.
    const candidates = [...group.values()].sort(
      (a, b) =>
        Number(stamps.has(b.timestamp ?? NaN)) -
        Number(stamps.has(a.timestamp ?? NaN)),
    );
    missing.push(...candidates.slice(present.length));
  }
  return missing;
}

/** Übernimmt Ziele und Körperdaten nur dort, wo auf dem Gerät noch die
 *  Standardwerte stehen — ein altes Backup soll eigene Werte nicht
 *  zurückdrehen. */
function settingsPatch(
  fromFile: z.infer<typeof settingsSchema>,
  current: Settings,
): Partial<Settings> {
  const patch: Partial<Settings> = {};
  if (!fromFile) return patch;
  for (const keys of [GOAL_KEYS, BODY_KEYS]) {
    if (keys.some((key) => current[key] !== DEFAULT_SETTINGS[key])) continue;
    for (const key of keys) {
      const value = fromFile[key];
      if (value !== undefined && value !== current[key])
        Object.assign(patch, { [key]: value });
    }
  }
  return patch;
}

function collect<T>(
  schema: z.ZodType<T>,
  items: unknown[],
): { valid: T[]; invalid: number } {
  const valid: T[] = [];
  let invalid = 0;
  for (const item of items) {
    const result = schema.safeParse(item);
    if (result.success) valid.push(result.data);
    else invalid++;
  }
  return { valid, invalid };
}

export async function importBackup(
  raw: string,
  database: AppDatabase = db,
): Promise<ImportResult> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("Die Datei ist kein gültiges JSON.");
  }

  const parsed = backupSchema.safeParse(json);
  if (!parsed.success)
    throw new Error(
      "Die Datei hat nicht das Format eines Sunny-Orbit-Backups.",
    );

  const entries = collect(entrySchema, parsed.data.entries);
  const measurements = collect(measurementSchema, parsed.data.measurements);
  const activities = collect(activitySchema, parsed.data.activities);
  const invalid = entries.invalid + measurements.invalid + activities.invalid;

  if (
    entries.valid.length === 0 &&
    measurements.valid.length === 0 &&
    activities.valid.length === 0
  ) {
    throw new Error("Die Datei enthält keine verwertbaren Daten.");
  }

  const existing = await database.entries.toArray();
  const missing = missingEntries(entries.valid, existing);
  const skipped = entries.valid.length - missing.length;
  // Übernommene Tagessummen gibt es je Tag nur einmal: kommt eine neue
  // Summe für einen Tag, ersetzt sie die alte statt sich dazuzuaddieren.
  const toReplace = existing
    .filter(
      (old) =>
        old.source === "import" &&
        missing.some(
          (entry) =>
            entry.source === "import" &&
            entry.date === old.date &&
            entry.name === old.name,
        ),
    )
    .flatMap((old) => (old.id === undefined ? [] : [old.id]));
  // Fremde IDs nicht übernehmen — Dexie vergibt eigene.
  const toAdd = missing.map(({ id: _drop, ...entry }): FoodEntry => ({
    ...entry,
    source: entry.source as FoodEntry["source"],
    timestamp: entry.timestamp ?? Date.now(),
  }));

  await database.transaction(
    "rw",
    [database.entries, database.measurements, database.activities],
    async () => {
      if (toReplace.length > 0) await database.entries.bulkDelete(toReplace);
      if (toAdd.length > 0) await database.entries.bulkAdd(toAdd);
      for (const m of measurements.valid)
        await upsertMeasurement(m.date, m, database);
      for (const a of activities.valid)
        await upsertActivity(a.date, a.kcal, database, a.timestamp);
    },
  );

  const current = await getSettings(database);
  const patch = settingsPatch(parsed.data.settings, current);
  const settings = Object.keys(patch).length > 0;
  // Die Datei selbst ist eine Sicherung: auf einem neuen Gerät nicht
  // sofort an die nächste erinnern.
  const exportedAt = Date.parse(parsed.data.exportedAt ?? "");
  if (Number.isFinite(exportedAt) && exportedAt > (current.lastBackupAt ?? 0))
    patch.lastBackupAt = Math.min(exportedAt, Date.now());
  if (Object.keys(patch).length > 0) await saveSettings(patch, database);

  return {
    entries: toAdd.length,
    measurements: measurements.valid.length,
    activities: activities.valid.length,
    skipped,
    invalid,
    settings,
  };
}
