import { NavLink, useLocation } from "react-router-dom";
import { rememberNavDirection } from "../lib/navigation";
import {
  IconReports,
  IconSettings,
  IconToday,
  type IconComponent,
} from "../ui/icons";

/** Farbig ist nur der aktive Bereich — die Leiste selbst bleibt neutral. */
const TABS: {
  to: string;
  Icon: IconComponent;
  label: string;
}[] = [
  { to: "/heute", Icon: IconToday, label: "Heute" },
  { to: "/berichte", Icon: IconReports, label: "Berichte" },
  { to: "/mehr", Icon: IconSettings, label: "Mehr" },
];

const tabIndex = (path: string) =>
  TABS.findIndex((tab) => path.startsWith(tab.to));

/** Bildschirmwechsel als Push wie in Things: der alte Screen gleitet
 *  hinaus, der neue kommt aus der Richtung, in der der Tab liegt. Läuft
 *  über die View-Transition-API; Browser ohne sie wechseln hart. */
export function TabBar({ onToday }: { onToday: () => void }) {
  const location = useLocation();

  function rememberDirection(to: string) {
    const from = tabIndex(location.pathname);
    // Noch einmal auf „Heute" tippen führt zum heutigen Tag, wie man es
    // von iOS kennt.
    if (to === "/heute" && from === tabIndex(to)) onToday();
    rememberNavDirection(tabIndex(to) < from ? "back" : "forward");
  }

  return (
    <nav className="tabbar" aria-label="Hauptnavigation">
      {TABS.map(({ to, Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className="tab-link"
          viewTransition
          onClick={() => rememberDirection(to)}
        >
          {({ isActive }) => (
            <span className="tab" data-active={isActive}>
              <span className="tab-icon">
                <Icon size={22} />
              </span>
              {label}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
