import { Suspense, lazy, useCallback, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useSettings } from "../hooks/useSettings";
import { useToday } from "../hooks/useToday";
import { withReloadOnFailure } from "../lib/lazyImport";
import { AddSheet } from "../features/add/AddSheet";
import { ImportRoute } from "../features/import/ImportRoute";
import { MoreScreen } from "../features/settings/MoreScreen";
import { TodayScreen } from "../features/today/TodayScreen";
import { Loading } from "../ui/Loading";
import { IconPlus } from "../ui/icons";
import { ErrorBoundary } from "./ErrorBoundary";
import { TabBar } from "./TabBar";
import { useAreaColor } from "./useAreaColor";

// Recharts ist der größte Brocken im Bundle — erst laden, wenn die
// Berichte wirklich geöffnet werden.
const ReportsScreen = lazy(
  withReloadOnFailure(() =>
    import("../features/reports/ReportsScreen").then((m) => ({
      default: m.ReportsScreen,
    })),
  ),
);

export function App() {
  const settings = useSettings();
  const location = useLocation();
  const [addOpen, setAddOpen] = useState(false);
  // Der gewählte Tag lebt hier, damit das Plus auf den Tag einträgt, der
  // gerade angezeigt wird — nicht stur auf heute.
  // Die Wahl gilt nur für den Tag, an dem sie getroffen wurde: am nächsten
  // Morgen steht wieder „Heute" da.
  const today = useToday();
  const [selection, setSelection] = useState({ date: today, on: today });
  // Beim Öffnen des Dialogs festgehalten: Wer um 23:58 anfängt, trägt
  // auch um 00:01 noch auf den alten Tag ein.
  const [addDate, setAddDate] = useState(today);
  const dateKey = selection.on === today || addOpen ? selection.date : today;
  const selectDate = (date: string) => setSelection({ date, on: today });

  useAreaColor(location.pathname);

  const closeAdd = useCallback(() => setAddOpen(false), []);

  function openAdd() {
    setAddDate(location.pathname === "/heute" ? dateKey : today);
    setAddOpen(true);
  }

  return (
    <div className="app">
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Navigate to="/heute" replace />} />
          <Route
            path="/heute"
            element={
              <TodayScreen dateKey={dateKey} onDateChange={selectDate} />
            }
          />
          <Route
            path="/berichte"
            element={
              <Suspense
                fallback={<Loading label="Berichte werden geladen …" />}
              >
                <ReportsScreen />
              </Suspense>
            }
          />
          <Route path="/mehr" element={<MoreScreen />} />
          <Route
            path="/einstellungen"
            element={<Navigate to="/mehr" replace />}
          />
          <Route path="/import" element={<ImportRoute />} />
          <Route path="*" element={<Navigate to="/heute" replace />} />
        </Routes>

        <button
          type="button"
          className="fab"
          data-hidden={addOpen}
          onClick={openAdd}
          aria-label="Eintrag hinzufügen"
        >
          <IconPlus size={26} />
        </button>

        <TabBar onToday={() => selectDate(today)} />

        <AddSheet
          open={addOpen}
          date={addDate}
          apiKey={settings?.apiKey ?? ""}
          onClose={closeAdd}
        />
      </ErrorBoundary>
    </div>
  );
}
