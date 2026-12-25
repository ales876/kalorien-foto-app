import { formatNumber } from "../../lib/format";
import { KcalRing } from "../../ui/KcalRing";

/** Der Tagesstand im Kopf: die Zahl, nach der man handelt — was noch
 *  übrig ist — steht im Ring. Erfasste Aktivität erhöht das Tagesbudget:
 *  übrig = Ziel − Gegessen + Aktiv. */
export function DaySummary({
  kcal,
  goal,
  activityKcal,
}: {
  kcal: number;
  goal: number;
  activityKcal?: number | undefined;
}) {
  const budget = goal + (activityKcal ?? 0);
  const remaining = Math.round(budget - kcal);
  const over = remaining < 0;

  return (
    <div className="day-hero">
      <div className="ring-wrap">
        <KcalRing value={kcal} goal={budget} size={164} stroke={20} />
        <div className="ring-inner" aria-live="polite">
          <div className="ring-big">{formatNumber(Math.abs(remaining))}</div>
          <div className="ring-sub">{over ? "kcal drüber" : "kcal übrig"}</div>
        </div>
      </div>
      <dl className="day-kv">
        <div>
          <dt>Gegessen</dt>
          <dd>{formatNumber(kcal)}</dd>
        </div>
        <div>
          <dt>Ziel</dt>
          <dd>{formatNumber(goal)}</dd>
        </div>
        {activityKcal !== undefined && (
          <div>
            <dt>Aktiv</dt>
            <dd>+{formatNumber(activityKcal)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
