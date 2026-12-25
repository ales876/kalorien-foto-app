import {
  isBalanceGap,
  type BalanceGap,
  type EnergyBalance as Balance,
} from "../../lib/analysis";
import { formatNumber, formatSigned } from "../../lib/format";

/** Der Erhaltungsbedarf — gemessen aus Aufnahme und Gewichtsverlauf,
 *  nicht aus einer Formel geschätzt. Steht im Kopf der Berichte. */
export function EnergyBalance({ balance }: { balance: Balance | BalanceGap }) {
  return (
    <section className="balance" aria-labelledby="energiebilanz">
      <h2 className="card-title" id="energiebilanz">
        Energiebilanz
      </h2>
      {isBalanceGap(balance) ? (
        <p className="balance-lead">{balance.detail}</p>
      ) : (
        <>
          <div className="balance-hero">
            <span className="balance-figure">
              {formatNumber(balance.maintenance)}
            </span>
            <span className="balance-unit">kcal/Tag</span>
          </div>
          <p className="balance-lead">
            Dein rechnerischer Erhaltungsbedarf — abgeleitet aus dem, was du
            tatsächlich gegessen hast, und deiner Gewichtsentwicklung.
          </p>

          <div className="balance-facts">
            <Fact
              label="Ø Aufnahme"
              value={`${formatNumber(balance.averageIntake)} kcal`}
              note={`an ${balance.loggedDays} Tagen`}
            />
            <Fact
              label="Gewicht"
              value={`${formatSigned(balance.weightChange)} kg`}
              note={`in ${balance.days} Tagen`}
            />
            <Fact
              label={balance.dailyBalance < 0 ? "Defizit" : "Überschuss"}
              value={`${formatNumber(Math.abs(balance.dailyBalance))} kcal`}
              note="pro Tag"
            />
          </div>
        </>
      )}
    </section>
  );
}

function Fact({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="balance-fact">
      <span className="balance-fact-label">{label}</span>
      <span className="balance-fact-value">{value}</span>
      <span className="balance-fact-note">{note}</span>
    </div>
  );
}
