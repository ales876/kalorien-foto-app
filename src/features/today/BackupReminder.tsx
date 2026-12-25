import { useState } from "react";
import { useLiveData } from "../../hooks/useLiveData";
import { messageOf } from "../../lib/errors";
import {
  daysWithoutBackup,
  firstEntryDate,
  isBackupDue,
  saveBackup,
  snoozeBackup,
} from "../../lib/safety";
import type { Settings } from "../../lib/types";
import { Notice } from "../../ui/Notice";
import { IconClose } from "../../ui/icons";

/** Erinnert alle zwei Wochen ans Backup — dort, wo man täglich ist. Die
 *  Daten liegen nur auf diesem Gerät. */
export function BackupReminder({ settings }: { settings: Settings }) {
  const first = useLiveData<string | undefined>(
    () => firstEntryDate(),
    [],
    undefined,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isBackupDue(settings, first)) return null;

  const days = daysWithoutBackup(settings, first);

  async function save() {
    setBusy(true);
    setError("");
    try {
      await saveBackup();
    } catch (err) {
      setError(messageOf(err, "Sichern fehlgeschlagen."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="reminder" aria-label="Backup-Erinnerung">
      <div className="reminder-row">
        <div className="reminder-text">
          <strong>Zeit für ein Backup</strong>
          <span>
            {settings.lastBackupAt === undefined
              ? "Noch nie gesichert."
              : `Das letzte ist ${days} Tage alt.`}
          </span>
        </div>
        <button
          type="button"
          className="btn reminder-save"
          onClick={save}
          disabled={busy}
        >
          Sichern
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Später erinnern"
          onClick={() => void snoozeBackup()}
        >
          <IconClose size={18} />
        </button>
      </div>
      {error && <Notice>{error}</Notice>}
    </section>
  );
}
