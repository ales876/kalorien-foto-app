import { formatTime, toDateKey } from "../../lib/date";
import { formatNumber } from "../../lib/format";
import { sumTotals } from "../../lib/nutrition";
import {
  MEALS,
  type Activity,
  type BodyMeasurement,
  type FoodEntry,
  type Meal,
  type Tone,
} from "../../lib/types";
import { IconActivity, IconBody } from "../../ui/icons";
import { MEAL_ICONS } from "../../ui/mealIcons";
import { WeightRow } from "../weight/WeightRow";
import { ActivityRow } from "./ActivityRow";
import { EntryRow } from "./EntryRow";
import { StationHead } from "./StationHead";

interface Node {
  key: string;
  /** Minuten seit Mitternacht — nur zum Sortieren. */
  minutes: number;
  title: string;
  tone: Tone;
  hasEditing?: boolean;
  render: () => React.ReactNode;
}

/** Übliche Uhrzeit je Mahlzeit — greift, wenn der Zeitstempel nicht zum
 *  Tag gehört (verschobene, kopierte oder importierte Einträge). */
const MEAL_MINUTES: Record<Meal, number> = {
  fruehstueck: 8 * 60,
  mittag: 12 * 60 + 30,
  snack: 15 * 60 + 30,
  abend: 19 * 60,
};

/** Ein Zeitstempel zählt nur, wenn er auf den Tag des Eintrags fällt.
 *  Sonst stünde bei einem nachgetragenen Eintrag die Uhrzeit des
 *  Nachtragens. */
function timeOfDay(
  date: string,
  timestamp: number,
  fallbackMinutes: number,
): { minutes: number; label: string | null } {
  const stamp = new Date(timestamp);
  if (toDateKey(stamp) !== date)
    return { minutes: fallbackMinutes, label: null };
  return {
    minutes: stamp.getHours() * 60 + stamp.getMinutes(),
    label: formatTime(timestamp),
  };
}

/** Der Tag als Zeitstrahl: alles, was erfasst wurde, in der Reihenfolge
 *  der Erfassung — Mahlzeiten mit ihren Einträgen, Gewicht, Aktivität.
 *  Jede Station ist eine Karte in ihrer Farbe, ein kurzer Strich
 *  verbindet sie mit der nächsten. */
export function DayTimeline({
  entries,
  activity,
  measurement,
  editingId,
  onEdit,
}: {
  entries: FoodEntry[];
  activity: Activity | undefined;
  measurement: BodyMeasurement | undefined;
  editingId: number | null;
  onEdit: (id: number | null) => void;
}) {
  const nodes: Node[] = [];

  for (const meal of MEALS) {
    const ofMeal = entries.filter((entry) => entry.meal === meal.id);
    if (ofMeal.length === 0) continue;
    const timed = ofMeal
      .map((entry) => ({
        entry,
        ...timeOfDay(entry.date, entry.timestamp, MEAL_MINUTES[meal.id]),
      }))
      .sort((a, b) => a.minutes - b.minutes);
    const sorted = timed.map((item) => item.entry);
    const first = timed[0];
    if (!first) continue;
    const MealIcon = MEAL_ICONS[meal.id];
    const hasEditing = sorted.some((entry) => entry.id === editingId);
    const time = timed.find((item) => item.label !== null)?.label ?? null;
    nodes.push({
      key: `meal-${meal.id}`,
      title: meal.label,
      minutes: first.minutes,
      tone: meal.tone,
      hasEditing,
      render: () => (
        <>
          <header className="meal-header">
            <StationHead Icon={MealIcon} title={meal.label} time={time} />
            <span className="station-value">
              {formatNumber(sumTotals(sorted).kcal)} kcal
            </span>
          </header>
          {sorted.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              expanded={entry.id === editingId}
              onToggle={onEdit}
            />
          ))}
        </>
      ),
    });
  }

  if (measurement?.weightKg !== undefined) {
    const { minutes, label } = timeOfDay(
      measurement.date,
      measurement.timestamp,
      7 * 60,
    );
    nodes.push({
      key: "weight",
      title: "Gewicht",
      minutes,
      tone: "rose",
      render: () => (
        <WeightRow
          measurement={measurement}
          label="Gewicht"
          head={<StationHead Icon={IconBody} title="Gewicht" time={label} />}
        />
      ),
    });
  }

  if (activity) {
    const { minutes, label } = timeOfDay(
      activity.date,
      activity.timestamp,
      21 * 60,
    );
    nodes.push({
      key: "activity",
      title: "Aktivität",
      minutes,
      tone: "sky",
      render: () => (
        <ActivityRow
          activity={activity}
          head={
            <StationHead
              Icon={IconActivity}
              title="Aktivität"
              time={label}
              note="erhöht das Budget"
            />
          }
        />
      ),
    });
  }

  nodes.sort((a, b) => a.minutes - b.minutes);

  return (
    <ol className="timeline">
      {nodes.map((node) => (
        <li
          className="station"
          key={node.key}
          data-tone={node.tone}
          data-has-editing={node.hasEditing}
        >
          <section aria-label={node.title}>{node.render()}</section>
        </li>
      ))}
    </ol>
  );
}
