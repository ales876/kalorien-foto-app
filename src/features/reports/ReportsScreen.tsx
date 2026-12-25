import { useState } from "react";
import { useSettings } from "../../hooks/useSettings";
import { computeEnergyBalance, isBalanceGap } from "../../lib/analysis";
import { lastNDays } from "../../lib/date";
import { db } from "../../lib/db";
import type { Activity, BodyMeasurement, FoodEntry } from "../../lib/types";
import { Hero } from "../../ui/Hero";
import { Segmented } from "../../ui/Segmented";
import { EnergyBalance } from "./EnergyBalance";
import { KcalChart } from "./KcalChart";
import { MeasurementsCard } from "./MeasurementsCard";
import { WeightChart } from "./WeightChart";
import { useLiveData } from "../../hooks/useLiveData";

const RANGES = [
  { value: 7, label: "7 Tage" },
  { value: 30, label: "30 Tage" },
  { value: 90, label: "90 Tage" },
] as const;

export function ReportsScreen() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const range = lastNDays(days);
  const from = range[0] ?? "";

  const entries = useLiveData<FoodEntry[]>(
    () => db.entries.where("date").aboveOrEqual(from).toArray(),
    [from],
    [],
  );
  const measurements = useLiveData<BodyMeasurement[]>(
    () => db.measurements.where("date").aboveOrEqual(from).sortBy("date"),
    [from],
    [],
  );
  const activities = useLiveData<Activity[]>(
    () => db.activities.where("date").aboveOrEqual(from).toArray(),
    [from],
    [],
  );
  const settings = useSettings();
  const balance = computeEnergyBalance(entries, measurements);

  return (
    <div className="screen">
      <Hero area="reports" title="Berichte">
        <Segmented
          label="Zeitraum"
          options={RANGES}
          value={days}
          onChange={setDays}
        />
        <EnergyBalance balance={balance} />
      </Hero>

      {!isBalanceGap(balance) && (
        <p className="balance-note">
          Gerechnet mit rund 7.000 kcal je Kilogramm Körperfett — eine
          Faustzahl, kein exakter Wert.
        </p>
      )}
      <KcalChart
        range={range}
        entries={entries}
        activities={activities}
        goal={settings?.kcalGoal ?? 0}
      />
      <WeightChart measurements={measurements} />
      <MeasurementsCard measurements={measurements} />
    </div>
  );
}
