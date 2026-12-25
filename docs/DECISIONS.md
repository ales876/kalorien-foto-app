# Entscheidungen

Kurze Begründungen zu Punkten, die Zeit gekostet haben. Bitte nicht ohne
Not umkehren.

## 1. Produktsuche liegt lokal, nicht live

Open Food Facts ist aus einer reinen Browser-App nicht verlässlich nutzbar:

| Endpunkt                                | Befund                                       |
| --------------------------------------- | -------------------------------------------- |
| `search.openfoodfacts.org` (offiziell)  | keine CORS-Header, im Browser unerreichbar   |
| `world.openfoodfacts.org/cgi/search.pl` | veraltet, unter Last 503, 10 Anfragen/Minute |
| `api/v2/search?q=`                      | ignoriert Volltext                           |
| tiefes Paginieren                       | nach 10 Seiten HTTP 401                      |
| `api/v2/product/{barcode}`              | funktioniert, CORS `*`, stabil               |

Deshalb baut `scripts/build-de-index.py` aus dem offiziellen CSV-Export
(1,3 GB gzip, der für Massendaten vorgesehene Weg) 50.000 deutsche Produkte
mit vollständigen Nährwerten nach `public/de-foods.json`. Rein deutsche
Listungen werden bevorzugt, weil Mehrländer-Einträge oft französische oder
spanische Namen tragen („Skyr" fand sonst „Fromage Blanc").

Laufzeit: Suche → lokal, sonst live. Barcode → lokal, sonst live.

## 2. Erhaltungsbedarf wird gemessen, nicht geschätzt

`analysis.ts → computeEnergyBalance()` rechnet aus tatsächlicher Aufnahme und
Gewichtsverlauf zurück:

```
Bilanz/Tag       = Gewichtstrend/Tag × 7000
Erhaltungsbedarf = Ø Aufnahme − Bilanz/Tag
```

Der Trend ist der Median der Steigungen zwischen allen Wiegungspaaren
(Theil-Sen). Vorher zählten nur erste und letzte Wiegung: Ein Kilo Wasser
am letzten Tag verschob den Bedarf bei 14 Tagen um 500 kcal. Alternative
wäre eine Ausgleichsgerade; auch sie zieht ein Ausreißer am Rand noch
deutlich mit.

Schutzgrenzen: mindestens zwei Wiegungen, 14 Tage, 10 erfasste Tage. Darunter
wird benannt, was fehlt. Der laufende Tag ist ausgenommen, weil meist erst
halb erfasst. Die Konstanten stehen exportiert in `analysis.ts`.

## 3. Aktivität: Tagesbudget ja, Energiebilanz nein

Auf der Heute-Seite erhöht die erfasste Aktivität das Tagesbudget
(übrig = Ziel − Gegessen + Aktiv), auch in den Wochenringen — so hat es
der Nutzer am 2026-09-03 gewünscht. In der Energiebilanz der Berichte
wird sie **nicht** verrechnet: Der gemessene Erhaltungsbedarf kommt aus
dem realen Gewichtsverlauf und enthält die Bewegung bereits; sie
abzuziehen würde sie doppelt zählen.

## 4. HashRouter

GitHub Pages liefert für Unterpfade keine `index.html`. Mit BrowserRouter
gäbe ein Reload auf `/berichte` einen 404. Die Routen liegen deshalb hinter
`#/`.

## 5. Datenbankname bleibt „KcalScanner"

Der Name stammt aus der ersten Version. Unter ihm liegen die Daten auf dem
Gerät; eine Umbenennung würde sie unsichtbar machen. Schema-Versionen 1 und
2 bleiben stehen, Dexie migriert automatisch.

## 6. Vorschläge werden abgeleitet, nicht gepflegt

Keine Favoritenliste. `suggestions.ts` gewichtet die letzten 60 Tage:

```
score = Häufigkeit × 1,0 + gleiche Mahlzeit × 1,5 + max(0, 14 − Alter) × 0,2
```

Einträge mit `source: "import"` sind ausgeschlossen — eine übernommene
Tagessumme ist kein wiederholbares Lebensmittel.

## 7. Apple Health per Deep-Link statt HealthKit

HealthKit ist nativen Apps vorbehalten. Ein Kurzbefehl kann die aktive
Energie lesen und `…/#/import?aktiv=624` öffnen; die Route `ImportRoute`
übernimmt den Wert für heute. Eine tägliche Automation ist möglich, öffnet
aber jedes Mal kurz die App.

## 8. Foto-Analyse über das SDK mit strukturierter Ausgabe

Statt Freitext mit JSON-Bereinigung: `client.messages.parse` mit
`zodOutputFormat`. Die Antwort ist schema-garantiert, ungültige Werte werden
abgefangen. Der Key gehört dem Nutzer und liegt nur auf dem Gerät; der
direkte Browser-Aufruf (`dangerouslyAllowBrowser`) ist deshalb vertretbar.
Modell: `claude-opus-5`, Denktiefe „medium" — ein Foto kostet rund einen
Cent.

## 9. „Formel-Variante" statt „Geschlecht"

Mifflin-St Jeor kennt zwei Varianten. Das ist eine Eigenschaft der Formel,
keine Aussage über Menschen. Die Formulierung bitte beibehalten.

## 10. Bewegung — nach Things 3

Vorlage war eine Bildschirmaufnahme von Things 3 (2026-09-02). Daraus
übernommen:

- **Bearbeiten an Ort und Stelle.** Eine Zeile klappt zur Karte auf
  (Höhe über `grid-template-rows: 0fr → 1fr`), der Rest dimmt auf 35 %,
  unten erscheint eine Werkzeugleiste (Löschen · Fertig) mit
  Popover-Einblenden; das Plus verschwindet solange. Zuklappen speichert
  automatisch — Fertig, Escape oder ein Tipp daneben.
- **Push zwischen den Bereichen.** View-Transition-API: der alte Screen
  gleitet um 28 % nach links und dimmt, der neue kommt von rechts;
  zurück umgekehrt. Tab-Leiste und Plus haben eigene
  `view-transition-name`s und bleiben stehen. Ohne API-Unterstützung
  wechselt der Browser hart.
- **Plus wächst in den Dialog.** Der Dialog wächst aus der Mitte des
  Plus heraus (transform-origin auf dem Knopf, Federkurve), der Knopf
  wird dabei größer und verblasst; beim Schließen schrumpft der Dialog
  ins Plus zurück. Vorlage: zweite Things-Aufnahme vom 2026-09-03.
- **Neue Zeile blitzt auf.** Einträge, die jünger als drei Sekunden sind,
  erscheinen mit einem Nachhall in `--accent-soft`, der verblasst.
- Eigene Kurven (`--ease-out`, `--ease-spring`) statt `ease`, Sheet
  gleitet herein und hinaus, Dialogschritte und Tageswechsel gleiten in
  Blätterrichtung, Ringe und Balken animieren ihren Füllstand.
  `prefers-reduced-motion` schaltet alles ab.

## 10a. Farben haben feste Aufgaben

Ersetzt am 25.12.2026 die drei Rollen Akzent, Flieder, Gegenfarbe und die
vier wählbaren Paletten. Alles Weitere steht unter Punkt 20.

## 11. Dark Mode folgt dem System

Keine eigene Umschaltung: `prefers-color-scheme` entscheidet. Die
Nachtfarben sind warmes Violett statt Schwarz. Große Pastellflächen wirken
im Dunkeln schmutzig, deshalb bleiben die Karten dort violett und die Töne
leuchten nur in Symbolkacheln und Zahlen. Diagramme nutzen dieselben
Tokens über `var()` in SVG-Attributen.

## 12. Suche: eigene Einträge zuerst

„Produkt suchen" zeigt zuerst Treffer aus den eigenen Einträgen der
letzten 365 Tage (auch Foto und Hand, keine Tagessummen), zusammengefasst
je Lebensmittel mit der zuletzt genutzten Menge — dann den Produktindex,
zuletzt die Live-Suche. Ersetzt ein eigenes „Quick Find".

## 13. Getränke in ml

Der Produktindex kennt keine Kategorien, deshalb erkennt `guessUnit()`
Getränke am Namen (Milch, Drink, Saft, Kaffee, „0,5 l", …). Solche
Einträge tragen `unit: "ml"`; Nährwerte gelten dann pro 100 ml, die
Rechnung bleibt identisch. Bearbeiten zeigt die Einheit, ändert sie
aber nicht — ein Fehlgriff wird über den Namen korrigiert. Über
350 kcal je 100 gilt immer Gramm: „Vollmilch" ist dann Schokolade.

## 14. Standardwerte

Ziele 1.650 kcal, 120 g Protein, 220 g KH, 25 g Fett; Körperdaten
179 cm, 40 Jahre, Formel-Variante männlich (Wunsch vom 2026-09-03).
`getSettings()` hebt unveränderte Ziele der ersten Version (2.000/130/
200/70) auf diese Werte an und überführt einen alten Jahrgang in das
Alter.

## 15. Datenbankfehler nach der Pause im Hintergrund

iOS schließt IndexedDB-Verbindungen, wenn die PWA länger im Hintergrund
lag. Der Schreibvorgang gelingt dann oft noch, die nachfolgende
Live-Abfrage wirft — und `useLiveQuery` reicht solche Fehler beim
Rendern weiter, was direkt die Fehlerseite auslöste. Deshalb:

- `db.on("close")` und `visibilitychange` öffnen die Verbindung wieder.
- Schreibzugriffe laufen über `withRetry()`: einmal neu öffnen, dann
  erneut versuchen.
- Alle Live-Abfragen laufen über `useLiveData()`, das den Fehler fängt,
  die Verbindung erneuert, dreimal nachfasst und notfalls beim letzten
  Wert derselben Abfrage bleibt.
- `unhandledrejection` fängt Datenbank- und Nachladefehler global ab.
- Die Fehlerseite bietet „Nochmal versuchen" ohne Neuladen und zeigt die
  Details aufklappbar; der letzte Fehler liegt zusätzlich im
  localStorage unter `sunny-orbit:letzter-fehler`.

Dazu bleibt der Service Worker bei `cleanupOutdatedCaches: false` — sonst
verlieren geöffnete Sitzungen nach einem Deploy ihre nachladbaren
Bausteine.

## 16. Der Tag als Zeitstrahl

Die Tagesansicht listet nicht mehr vier feste Mahlzeitkarten, sondern
zeigt in zeitlicher Reihenfolge, was erfasst wurde: Mahlzeiten mit ihren
Einträgen, Gewicht, Aktivität. Jede Station ist eine Karte in ihrer Farbe,
ein kurzer Strich verbindet sie mit der nächsten.

Die Uhrzeit stammt aus dem Zeitstempel, wird aber **nur angezeigt, wenn
sie auf den Tag des Eintrags fällt**. Verschobene, kopierte und
importierte Einträge tragen sonst die Uhrzeit des Nachtragens. Solche
Stationen werden nach der üblichen Uhrzeit ihrer Mahlzeit einsortiert
(Frühstück 8:00, Mittag 12:30, Snack 15:30, Abend 19:00) und zeigen
keine Zeit.

## 17. Kalorien-Diagramm mit Budget statt Ziel

Die Balken zeigen die Aufnahme, die gestufte Linie das Tagesbudget aus
Ziel plus erfasster Aktivität. Balken über dem Budget sind rot. Vorher
stand dort eine feste Ziellinie, wodurch jeder Tag mit viel Bewegung
nach einer Überschreitung aussah.

## 18. Fremde Fehler bleiben lokal

`html5-qrcode` wirft bloße Zeichenketten statt `Error` — und beim
Anhalten eines nie gestarteten Scanners sogar synchron, sodass ein
angehängtes `.catch()` nicht greift. Der Fehler flog dadurch aus dem
Effekt-Aufräumer in die Fehlergrenze, die ihn als
„undefined: undefined" anzeigte und die ganze App ersetzte.

- `stopSafely()` in `BarcodeFlow` fängt beide Wurfarten ab.
- Anlegen und Starten des Scanners laufen im selben `try` und melden
  im Dialog statt zu werfen.
- `messageOf()` (`lib/errors.ts`) macht aus jedem Wurf einen lesbaren
  Text; alle Fehlermeldungen der App gehen darüber.
- Der Erfassen-Dialog hat eine eigene Fehlergrenze (`compact`): ein
  Fehler dort zeigt eine Meldung mit „Nochmal versuchen", der Rest der
  App bleibt bedienbar.

## 19. Zahlenfelder sind Textfelder

Alle Eingaben für Zahlen laufen über `ui/NumberField.tsx`. Es nutzt
bewusst `type="text"` mit `inputMode="decimal"` bzw. `"numeric"`:

- Ein `type="number"` akzeptiert laut HTML nur den Punkt als
  Trennzeichen. Auf der deutschen iOS-Tastatur tippt man ein Komma, die
  Eingabe gilt dann als ungültig und der Browser gibt einen leeren Wert
  zurück. Beim Tippen von „74,5" blieb am Ende „5" stehen — aufgefallen
  mit iOS 27 bei der Gewichtseingabe.
- `inputMode` sorgt trotzdem für die Zahlentastatur.
- `sanitizeNumberInput()` lässt nur Ziffern und ein Trennzeichen durch,
  `parsePositive()` / `parseNonNegative()` rechnen Komma in Punkt um.
- Vorbelegte Dezimalwerte stehen über `toInputValue()` mit Komma da,
  passend zur sonstigen Schreibweise der App.

## 20. Pastell-Design

Freigegeben am 25.12.2026 nach drei Entwurfsrunden. Wunsch: „heller, mit
Pastellfarben, es soll Spaß machen, die App zu öffnen".

- **Je Bereich ein farbiger Kopf:** Heute Minze, Berichte Flieder, Mehr
  Pfirsich. Er trägt, was dort zuerst zählt. Vanille war als Kopf zu grell
  und lag direkt über der ebenfalls gelben Frühstückskarte.
- **Je Station ein Ton** (`data-tone`): Frühstück Gelb, Mittag Pfirsich,
  Snack Minze, Abend Flieder, Gewicht Rosa, Aktivität Hellblau. Die Wege im
  Erfassen-Dialog nutzen dieselben Töne.
- **Flieder** trägt Aktionen, Auswahl und Fortschritt. **Rot** heißt über
  dem Budget, Fehler oder Löschen, sonst nichts.
- **Keine wählbaren Akzentfarben mehr.** Das Design lebt von festen
  Farben. Alternative wäre gewesen, nur Plus und Auswahl färben zu lassen.
  Ein früher gespeicherter Wert `palette` in den Einstellungen stört nicht.
- **Schwebende Leiste, Plus daneben:** Vorher lag das Plus über der Leiste
  und verdeckte Einträge. Es ist dunkel auf Flieder; Weiß wäre auf Pastell
  kaum zu sehen (ersetzt den früheren Wunsch nach einem weißen Plus).
- **Kein Quellensymbol je Eintrag:** Ob per Barcode oder Suche erfasst,
  hilft beim Lesen des Tages nicht. Fotos bleiben.
- **Löschen von Gewicht und Aktivität** steht auf der Heute-Seite im
  aufgeklappten Feld, wie bei den Lebensmitteln.
- **Schriften** (Source Serif 4, Instrument Sans) liegen in der App, nicht
  bei einem Fremdanbieter: keine Anfrage nach außen, offline nutzbar.
- **Kontraste** aller Schrift-Flächen-Paare prüft `tokens.test.ts` gegen
  WCAG AA, hell und dunkel. Neue Farben dort eintragen.
- **Icon:** der Tagesring als Umlaufbahn auf Minze, mit kleinem Planeten.

## 21. Schutz der Daten

Alles liegt nur auf dem Gerät, eine Cloud ist nicht gewünscht. Deshalb:

- Beim Start bittet die App um dauerhaften Speicher
  (`navigator.storage.persist`). Ob das Gerät zustimmt, entscheidet es.
- Nach 14 Tagen ohne Sicherung erinnert eine Karte auf „Heute", „Später"
  schweigt drei Tage. Alternative wäre ein stiller Hinweis unter „Mehr",
  den man aber nie sähe.
- Gesichert wird über das Teilen-Menü („In Dateien sichern"), sonst als
  Download. Abgebrochenes Teilen zählt nicht als Sicherung.
- Die Datei enthält Einträge, Messungen, Aktivität, Ziele und
  Körperdaten, **nie den API-Key**.
- Beim Einspielen wird gezählt statt nur nachgesehen: Zwei gleiche
  Kaffees am selben Tag bleiben zwei. Eigene Ziele werden nicht
  überschrieben, nur Standardwerte.

## 22. Der gewählte Tag gilt bis Mitternacht

iOS hält die App über Nacht im Speicher. `useToday()` prüft um Mitternacht
und bei jeder Rückkehr; am neuen Tag steht wieder „Heute" da. Ist der
Erfassen-Dialog offen, bleibt es beim Tag, an dem er geöffnet wurde.

## 23. Bedienung

- **Menge** hat Minus und Plus mit glatten Schritten, beim Bestätigen
  zusätzlich ½, 1, 1½ und 2 Portionen: seltener Tastatur.
- **Bearbeiten** zeigt zuerst Menge und Mahlzeit, Name und Nährwerte
  klappen auf.
- **Vorschläge** fassen gleiche Namen zusammen, auch bei abweichenden
  Nährwerten; die Suche zeigt weiter alle Fassungen.
- **Protein über dem Ziel** wird nicht rot, dort ist mehr kein Fehler.
- **Unbekannter Barcode:** selbst anlegen, der Barcode wird gemerkt. Eigene
  Einträge gehen dem Produktindex vor.
- **Foto:** bleibt nach einem Fehler für einen neuen Versuch stehen.

## Fallstricke

| Falle                                                  | Was passiert                                                       | Richtig                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------- |
| `<input type="number">` für Kommazahlen                | deutsches Komma macht die Eingabe ungültig, der Wert kommt leer an | `NumberField` (`type="text"` + `inputMode`) |
| `toISOString()` für Datumsschlüssel                    | verschiebt nachts den Tag (UTC)                                    | `toDateKey()` aus `date.ts`                 |
| Recharts `domain={["dataMin - 1", …]}` bei zwei Reihen | Achse zeigt 99999                                                  | `paddedDomain()` aus `chartStyle.ts`        |
| `User-Agent`-Header im Browser                         | verbotener Header, CORS-Preflight                                  | Kennung als Query-Parameter                 |
| `white-space: nowrap` global auf `.row-sub`            | schneidet Erklärtexte ab                                           | nur in `.row-button`                        |
| Funktionen aus Komponentendateien exportieren          | oxlint bricht Fast Refresh an                                      | nach `lib/` verschieben                     |
| Screenshot direkt nach Reload                          | Recharts mitten in der Animation                                   | 2–3 s warten                                |
| Parameter-Properties im Konstruktor                    | `erasableSyntaxOnly` verbietet sie                                 | Feld explizit deklarieren                   |
| Hugging-Face-Parquet per DuckDB                        | HTTP 429 nach vielen Range-Requests                                | CSV-Export streamen                         |

## Nicht bauen ohne Nachfrage

KI-Coach, Rezepte, Intervallfasten, Wasser-Tracking, Cloud-Synchronisation.
