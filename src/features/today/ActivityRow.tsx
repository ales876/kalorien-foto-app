import { useState, type ReactNode } from "react";
import { db, upsertActivity } from "../../lib/db";
import { formatNumber, parseNonNegative } from "../../lib/format";
import type { Activity } from "../../lib/types";
import { DeleteButton } from "../../ui/DeleteButton";
import { IconCheck, IconPencil } from "../../ui/icons";
import { NumberField } from "../../ui/NumberField";

/** Die aktive Energie als Zeile im Zeitstrahl — an Ort und Stelle
 *  änderbar, ein Wert je Tag. */
export function ActivityRow({
  activity,
  head,
}: {
  activity: Activity;
  head: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(activity.kcal));
  const parsed = parseNonNegative(value);

  async function save() {
    if (parsed === undefined) return;
    await upsertActivity(activity.date, Math.round(parsed));
    setEditing(false);
  }

  return (
    <div className="row entry-row" data-expanded={editing}>
      <button
        type="button"
        className="entry-main"
        aria-expanded={editing}
        onClick={() => {
          setValue(String(activity.kcal));
          setEditing((open) => !open);
        }}
      >
        {head}
        <span className="row-value">+{formatNumber(activity.kcal)} kcal</span>
        <span className="row-pencil" aria-hidden="true">
          <IconPencil size={16} />
        </span>
      </button>
      <div className="entry-editor" inert={!editing} aria-hidden={!editing}>
        <div className="entry-editor-clip">
          {editing && (
            <form
              className="entry-editor-inner activity-editor"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <div className="field">
                <label className="field-label" htmlFor="activity-edit">
                  Aktive Energie (kcal)
                </label>
                <NumberField
                  id="activity-edit"
                  integer
                  autoFocus
                  value={value}
                  onChange={setValue}
                />
              </div>
              <div className="editor-actions">
                <DeleteButton
                  label="Aktivität löschen"
                  onDelete={() =>
                    activity.id !== undefined
                      ? db.activities.delete(activity.id)
                      : undefined
                  }
                />
                <button
                  type="submit"
                  className="btn"
                  disabled={parsed === undefined}
                >
                  <IconCheck size={17} />
                  Fertig
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
