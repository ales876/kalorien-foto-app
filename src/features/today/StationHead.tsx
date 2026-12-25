import type { IconComponent } from "../../ui/icons";

/** Kopf einer Station: Symbolkachel im Ton der Station, Name, Uhrzeit. */
export function StationHead({
  Icon,
  title,
  time,
  note,
}: {
  Icon: IconComponent;
  title: string;
  time: string | null;
  note?: string;
}) {
  return (
    <span className="station-head">
      <span className="tile" aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="station-text">
        <span className="station-line">
          <span className="station-title">{title}</span>
          {time && <time className="station-time">{time}</time>}
        </span>
        {note && <span className="row-sub station-note">{note}</span>}
      </span>
    </span>
  );
}
