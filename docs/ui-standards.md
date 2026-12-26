# Gemeinsame UI-Regeln für Wa chochemer

Dieser Stand ergänzt die bestehenden Regeln zur gemeinsamen Abnahme (#69). Die Vorgaben für spätere Oberflächenänderungen gelten nach Freigabe. Ausschliesslich der App-Name «Wa chochemer» bleibt im Dialekt. Alle übrigen Beschriftungen, Hilfetexte, zugänglichen Namen und Druckansichten verwenden Schweizer Hochdeutsch (z. B. «Wochenplan», «Mittagessen», «Abendessen», «Resten», ss statt ß). Rezeptinhalte und technische Identifikatoren bleiben unverändert. Die [Projektregeln](../AGENTS.md) gelten auch für die Bedienoberfläche.

## Masse und Rollen

| Bereich | Vorgabe | Bestehende Grundlage in `prototype/styles.css` |
| --- | --- | --- |
| Abstände | 4 px für eng verbundene Elemente und Platz für den Fokusrahmen, 8 px innerhalb von kleinen Gruppen, 12 px zwischen Feldern oder Aktionen, 16 px als Karteninnenabstand, 24 px zwischen Abschnitten. Titel, Karten und Formulare verwenden dieselbe Inhaltskante. | `.editor-fields`, `.recipe-grid`, `.screen` |
| Typografie | Georgia für Seiten- und Dialogtitel, Systemschrift für Inhalte. Seitentitel 30–45 px, Dialogtitel 28 px, Abschnittstitel 20–26 px, Fliesstext 15–16 px mit Zeilenhöhe 1.45–1.55. Feldwerte mindestens 16 px, ergänzende Hinweise mindestens 12 px. | `h1`, `.editor-head h2`, `body`, `.editor-fields input` |
| Farben | Hintergrund `--bg` (#263d30), ruhigere Fläche `--surface` (#29352b), Text `--cream` (#f2eee4), Zusatztext `--muted` (#c0c8ba), Akzent `--lime` (#d8e8b4), dekorativer Akzent `--sage`. `--stroke` trennt Flächen. Auf heller Primäraktion steht dunkler Text. | Bestehende Root-Variablen und `.main-action` |
| Kontrast und Zustand | Normaler Text mindestens 4.5:1, grosse Schrift und zur Bedienung erforderliche Umrisse mindestens 3:1 gegenüber ihrer angrenzenden Fläche. Transparente Farben über der tatsächlich sichtbaren Fläche messen. Auswahl, Fehler und Fortschritt zusätzlich mit Text, Symbol oder Form kenntlich machen. | `[aria-pressed]`, `.recipe-choice-check`, `.recipe-editor-status` |
| Touch und Tastatur | Bedienelemente 44 × 44 CSS-Pixel oder grösser, auch bei einem kleineren Symbol. Zwischen benachbarten Aktionen mindestens 8 px. Sichtbare Beschriftung bei erklärungsbedürftigen Aktionen, zugänglicher Name bei reinen Icons. | `.main-action`, `.meal-recipe-options`, `#week-actions button` |
| Buttons | Eine Primäraktion pro Schritt, Nebenaktionen mit Rahmen oder ruhiger Fläche. Destruktive Aktionen räumlich absetzen und bestätigen lassen. Bei Platzmangel Beschriftung umbrechen oder Aktionen stapeln. Hauptaktion und Schliessen bleiben in langen Dialogen erreichbar. | `.main-action`, `.danger-action`, `.editor-head`, `.recipe-editor-footer` |
| Eingaben | Persistente Beschriftung oberhalb, volle Spaltenbreite und 44 px Mindesthöhe. Fehler am Feld zuordnen und Korrektur in Worten benennen. Bei fehlgeschlagener Speicherung bleiben Eingaben erhalten. | `.editor-fields`, `.recipe-editor-columns`, `.ingredient-measure` |
| Karten und Listen | 16 px Kartenradius, 12–16 px Abstand zwischen Karten. Rezeptbilder und Platzhalter erhalten denselben Rahmen. Rezeptwahl als vollständig bedienbare Zeile ab 72 px Höhe mit Titel über höchstens zwei sichtbare Zeilen, bekannter Dauer und Häkchen bei Auswahl. | `.archive-card`, `.meal-recipe-options`, `.recipe-choice-label` |
| Header | Seiten- oder Dialogtitel links, kontextbezogene Aktionen in derselben Kopfzone. Wechselnde Wochenaktionen behalten ihren Ort. Unter 360 px bündelt «Wochenaktionen» Einkauf und Drucken. | `.screen-heading`, `.editor-head`, `#week-actions` |
| Hauptnavigation | Zwei Symbolschaltflächen für Wochenplan und Kochbuch, jeweils mit zugänglichem Namen. Die aktuelle Ansicht erhält eine eigene Fläche, kontrastreiche Symbole, gleichbleibende Kreisform und `aria-current="page"`. Auf mobilen Fenstern schwebt jede Schaltfläche einzeln. Auf Desktop stehen beide im Header mit Tooltips. Abstand, Fokus und Safe Areas berücksichtigen. | `.primary-nav`, `.nav-action` und `[aria-current=page]` |
| Druck | Weisser Hintergrund, lesbare Schrift, Datum und Platz für handschriftliche Ergänzungen. Wochenplan mit sieben Tagen und Mittagessen/Abendessen auf A4 Hochformat. | Druckregeln zu `#weekly-print` |

## Fokus und Rückmeldungen

Der Fokusrahmen verwendet `--focus-width` und `--focus-offset` (je 2 px) sowie `--lime`. Der Browser zeigt ihn über `:focus-visible`. Am Elementrand bleiben mindestens 4 px Platz für den Rahmen. Scroll-Container und sticky Kopf- oder Fusszeilen müssen das fokussierte Element vollständig sichtbar lassen. Native Auswahllisten behalten ihre Bedienung. Bei zusammengesetzter Suche umfasst der Rahmen die Eingabeleiste. Eigenständige Aktionen behalten ihren eigenen Rahmen.

Dialoge fokussieren beim Öffnen Titel oder erstes sinnvolles Element und geben den Fokus nach dem Schliessen an den Auslöser zurück. Die Tab-Reihenfolge folgt der Lesereihenfolge. Fortschritt erhält eine zugängliche Statusmeldung, Animation folgt `prefers-reduced-motion`. Fortschrittswerte brauchen messbare Arbeitsschritte.

## Breiten und Umbruch

- Die Inhaltsbreite der Hauptansichten bleibt bei höchstens 1540 px. Karten, Bereichsüberschriften und Aktionen verwenden dieselbe Inhaltsbreite. Horizontale Safe Areas beidseitig berücksichtigen. Zwischen zwei gleichrangigen Aktionen zwei gleich breite Spalten vorsehen, sobald beide Beschriftungen passen.
- Dialoge verwenden ihre Aufgabe als Breitenmass. Kompakte Eingaben bis 480 px, Rezeptansicht bis 720 px Textbreite, komplexer Rezepteditor bis 900 px. Auf schmalen Fenstern Einspaltenlayout mit Seitenrand. Zwei Editor-Spalten ab 760 px, sofern beide Felder genügend Platz haben. Bei 200 % Zoom dieselben Regeln für Umbruch und Zugriff anwenden.
- Das Wochenplan-Layout folgt der verfügbaren Breite und der expliziten Tages-/Wochenwahl. Eine Bildschirmtastatur oder Querformat allein ändert diese Wahl nicht. Kopf- und Fussaktionen sollen auch bei geringer Höhe erreichbar sein. Wochenpfeile stehen bei der Tagesleiste oder um den Datumsbereich der Wochenansicht. Die Wischgeste ergänzt die sichtbaren Aktionen.

## Bestandsaufnahme und Abweichungen

- `prototype/index.html` liefert gemeinsame Dialogstruktur, Auswahlzeilen, Filter, Wochenplan und Navigation. `prototype/app.js`, `prototype/recipe-editor.mjs` und `prototype/responsive-planner.mjs` setzen Zustände und Interaktion. Gemeinsame Tokens zuerst in `prototype/styles.css` nutzen. Neue Komponenten anhand eines zweiten konkreten Einsatzes verallgemeinern.
- Frühere Regeln für `.week-controls .icon-btn`, `.editor-head button`, `.settings-back` und `.shopping-row` definieren Masse unter 44 px. Spätere Selektoren korrigieren einzelne Stellen. Pro Ansicht die wirksame Grösse messen, bevor alte Regeln entfernt werden. Die CSS-Datei mischt Ausnahmen, feste Abstände und wiederholte Hintergrundfarben. Bei einer späteren Umsetzung wiederholte Werte je Komponente durch gemeinsame Tokens ersetzen.
- Das Feedback in #68 zu unterschiedlichen Breiten führt zur gemeinsamen Inhaltskante und zu gleich breiten Nebenaktionen. Die in #71 freigegebene Rezeptansicht ordnet den Kochmodus als Primäraktion ein und gruppiert Bearbeiten, Drucken, Originalrezept und Löschen im Kopfmenü. Das Navigationsbeispiel aus #68 floss in die Entscheidung zu #72 ein. Die Importvorschau und ihr Status werden in #70 geprüft. Die Einkaufsansicht wird in #73 konzipiert.
- Die vorhandenen Browseraufnahmen zu #59 zeigen den Bestand bei [390 px](issue-59/nach-390-week.jpg), [844 px](issue-59/nach-844-week.jpg) und [1280 px](issue-59/nach-1280-week.jpg). Im Pilot konnten alle fünf Anhänge aus #68 über die GitHub-Verbindung visuell geprüft werden. Für die Platzierung der Wochenaktionen gilt die nachfolgende Entscheidung in #71.

## Layoutbeispiele zur Abnahme

Die Skizzen zeigen den Rezepteditor als Beispiel. Klammern stehen für Aktionen. Die Spalten sind schematisch.

```text
iPhone Portrait · 390 × 844
┌ Rezept bearbeiten   [×] ┐
│ Rezeptdaten              │
│ Zutaten                  │
│ Zubereitung              │
│      Inhalt scrollt      │
│    [Vorschau öffnen]     │
└──────────────────────────┘

iPhone Landscape · 844 × 390
┌ Rezept bearbeiten                                       [×] ┐
│ Rezeptdaten                    │ Zutaten und Zubereitung    │
│                                │ Inhalt scrollt             │
│                                        [Vorschau öffnen]    │
└──────────────────────────────────────────────────────────────┘

Desktop · 1280 × 800, Dialog bis 900 px
        ┌ Rezept bearbeiten                                      [×] ┐
        │ Rezeptdaten, Bild und Quelle │ Zutaten und Zubereitung     │
        │                              │                             │
        │                                        [Vorschau öffnen]   │
        └────────────────────────────────────────────────────────────┘
```

### Gemeinsame Abnahme

1. Bei 340, 390, 844 und 1280 px und bei 200 % Zoom lange Titel, Fehler, leere Zustände und fehlende Bilder prüfen. Aussenkanten stimmen überein, Inhalte bleiben ohne horizontales Seitenscrollen erreichbar.
2. Im Menüeditor mit Tab durch «Datum» und «Mahlzeit» gehen, im Rezepteditor bis zur Hauptaktion. Der Rahmen bleibt sichtbar. Dialog schliessen und Fokus am Auslöser prüfen.
3. Im Wochenplan «Wechseln» öffnen und ein Rezept wählen. Lange Titel und fehlende Fotos halten die Zeilenausrichtung stabil. Auswahl ist sichtbar und die Liste klappt ein.
4. In der Tages- und Wochenansicht für dieselbe Woche «Einkauf» und «Drucken» prüfen. In der Druckvorschau erscheinen sieben Tage. Auf dem iPhone zusätzlich Safari und installierte PWA in beiden Orientierungen mit Tastatur, Safe Areas und reduzierter Bewegung prüfen.
5. Tokens und Regeln im Dokumentations-PR gemeinsam bestätigen, insbesondere Seitenkanten, Aktionshierarchie und Kontraste. Die freigegebenen Entscheidungen zu #71 und #72 stehen in den folgenden Abschnitten.

## Rezeptdetail und Wochenplan zur Abnahme (#71)

Das Rezeptdetail folgt der Abschnittsreihenfolge aus der Importvorschau in #75. Auf die Zutaten folgen Beschreibung, Zubereitung und Nährwerte. Die beim Scrollen sichtbare Kopfzeile führt links zurück und öffnet rechts die verfügbaren Rezeptaktionen. Neben dem flexiblen Rezepttitel steht das freistehende Favoritenherz. «Kochmodus», Bring! und Einplanen bilden die kompakte, gleichrangige Aktionsgruppe nach Variante B. Bei Platzmangel bricht die Gruppe um. In der Tagesansicht teilen Überschrift, Datumsleiste und Karte dieselben Seitenkanten.

Der Chromium-Test `tests/issue71-browser.mjs` prüft die Aktionseinteilung, den Wechsel der Planansicht und die Rezeptaktionen bei 340 × 800, 390 × 844, 844 × 390, 768 × 1024 und 1280 × 800. Er verwendet ein synthetisches Haushaltsrezept und simuliert den Kontodienst. Mit installiertem Playwright und Chromium erzeugt der Lauf bei gesetztem `SCREENSHOTS` Aufnahmen für die fünf Viewports.

```sh
PLAYWRIGHT_MODULE=/pfad/zu/playwright/index.mjs CHROMIUM_PATH=/pfad/zu/chromium SCREENSHOTS=./screenshots node tests/issue71-browser.mjs
```

Unter der Rezeptkarte in der Tagesansicht stehen «Wochenansicht» und «Nächste Woche planen» mit den gleichen Inhaltskanten, gleich breit und mit 8 px Abstand. Beide Aktionen sind mindestens 44 px hoch. Beschriftungen dürfen umbrechen. Bei sehr schmaler Breite stehen die Aktionen untereinander. In der Wochenansicht steht «Zur Tagesansicht» oberhalb der Wochenübersicht. Einkauf und Druck bleiben im Kontext der angezeigten Woche erreichbar.

Der Drei-Punkte-Button «Weitere Rezeptaktionen» öffnet bei verfügbaren Aktionen das Menü. Bearbeiten und Löschen erscheinen nur für berechtigte Haushaltsrezepte, das Originalrezept nur mit gültiger Quelle. «Rezept löschen» ist als destruktive Aktion markiert. Der Dialog nennt den Rezepttitel und fokussiert zunächst «Abbrechen». Nach Abbruch kehrt der Fokus zum Drei-Punkte-Button zurück. Der Server prüft Haushaltszugehörigkeit, Rezeptversion und die Verwendung im Plan. Verplante Rezepte bleiben erhalten und die App zeigt den Grund an.

Die Geräteabnahme unter iOS ist offen.

## Hauptnavigation (#72)

- Variante A verwendet zwei eigenständige, gerundete Symbolschaltflächen. Einkauf befindet sich im Kontext des Wochenplans. Einstellungen haben ein eigenes Zahnrad im Header.
- Variante B ergänzt ein drittes Symbol für die Einkaufsansicht. Das erleichtert den direkten Zugriff und legt eine eigenständige Einkaufsliste nahe.
- Variante C fasst die zwei Ziele in einer Kapsel zusammen. Beide Symbole teilen sich eine durchgehende Fläche.

Fabian hat am 17. Dezember 2026 Variante A mit Kalender und Buch als reine Symbolnavigation freigegeben. Die Schaltflächen sind mindestens 44 × 44 px gross und liegen mindestens 8 px auseinander. Der mobile Abstand zum Inhaltsende geht über die Höhe der schwebenden Aktionen hinaus. Die Einkaufsaktion öffnet die bestehende Bring!-Vorbereitung in beiden Planansichten und verwendet die angezeigte Woche. Bei der Rückkehr zur Tages- oder Wochenansicht stellt die App den Fokus an der Einkaufsaktion oder am Menü für Wochenaktionen wieder her.

## Referenzbilder und unabhängige UI-Prüfung

Die [Referenzkandidaten zu #71 und #72](ui-reference/README.md) verwenden synthetische Testdaten und sind in #69 zur Abnahme vorgelegt. Der [UI-Prüfworkflow](ui-review-workflow.md) beschreibt ihre Prüfung und Versionierung. Zur Abnahme gehören auch messbare Kriterien, Funktionstests und die Prüfung auf einem echten iPhone.

## Freigegebene Zielvorgaben für die nächste UI-Iteration (#69, #71, #72)

Produktentscheidung vom 23. Dezember 2026, am selben Tag präzisiert. Die aktuelle Symbolvorgabe (1.5 px, grösste Symbole 28 px) ersetzt ausdrücklich die frühere Freigabe von 2 px und 26 px für die Hauptnavigation. Die Implementierung setzt diese Regeln für Rezeptdetail und Bedienicons um. Die Komponentenmasse bleiben bis zur persönlichen visuellen Abnahme vorläufig.

### Symbolsystem

- Tabler Icons (kostenfreie MIT-lizenzierte SVGs) ist die gemeinsame Symbolbibliothek. Keine kostenpflichtigen Pakete erforderlich. Quelle: https://github.com/tabler/tabler-icons und https://tabler.io/icons. Nur benötigte Original-SVGs beziehungsweise deren Pfade lokal und versionsgebunden einbinden, MIT-Lizenzhinweis mitliefern, keine externe CDN-Abhängigkeit und keine vollständige Icon-Bibliothek laden. Ein zentraler Symbolbestand mit eindeutigen Namen; gleiche Funktion verwendet dasselbe Symbol.
- Einheitlicher Outline-Stil mit freigegebener Strichstärke 1.5 px als visuelle Zielvorgabe im 24 × 24 SVG-Raster. Strichstärke zentral steuern und die tatsächliche Darstellung auch bei abweichender Symbolgrösse prüfen; unbeabsichtigte Verdickung durch Skalierung vermeiden. Gefüllte Variante gezielt zur Zustandsanzeige (Favorit). Icons ohne sichtbare Beschriftung haben einen zugänglichen Namen; dekorative Symbole werden für Screenreader ausgeblendet.
- 24 px ist ein vorläufiges Ausgangsmass, kein universell freigegebenes Endmass. Je nach Komponentengrösse und visueller Hierarchie anpassen. Startwerte zur visuellen Abnahme: Standardaktion 24 px, grösste Symbole (insbesondere Hauptnavigation) 28 px; kleinere Inline-Symbole nach Komponente. Schwebende Schaltflächen 48 × 48 px, Navigation 54 × 54 px, im kompakten Querformat 48 × 48 px. Die bestehende Mindest-Touchfläche 44 × 44 CSS-Pixel und 8 px Abstand bleiben verbindlich. Keine kleinere Touchfläche wegen eines kleineren Symbols. Abweichungen anhand realer Ansichten begründen. Fabian beurteilt die endgültigen Symbol- und Komponentengrössen nach Implementierung auf dem iPhone; 28 px bleibt bis dahin anpassbar.
- Die aus [Tabler Icons 3.61.0](https://github.com/tabler/tabler-icons/tree/v3.61.0) übernommenen SVG-Pfade liegen in der [lokalen Symbolsammlung](../prototype/assets/tabler/icons-3.61.0.svg). Die Sammlung enthält semantische Symbol-IDs für HTML und die dynamisch erzeugten Bedienelemente. Der [originale MIT-Lizenzhinweis](../prototype/assets/tabler/LICENSE) liegt daneben. Die CSS-Strichstärke wird über `--icon-stroke` gesetzt. Die Outline-Pfade halten sie durch `vector-effect="non-scaling-stroke"` auch bei 16 oder 28 px Symbolgrösse konstant.
- App-Marke, Favicon und PWA-Bildzeichen verwenden die vorhandenen PNGs. Der Einkaufsbeutel bezeichnet in der App die Einkaufsfunktion und steht in der Rezeptansicht auch für die Aktion mit dem zugänglichen Namen «Bring!». Die Bring!-Markenelemente auf öffentlichen Rezeptseiten stammen weiterhin vom bestehenden Bring!-Widget. Native Schalter, Auswahllisten, Aufklappmarker und dekorative Statuspunkte behalten ihre eigenen Darstellungen.

| Funktion | Symbol-ID | Tabler-Name |
| --- | --- | --- |
| Wochenplan | `weekly-plan` | `calendar-week` |
| Kochbuch | `cookbook` | `book` |
| Kochmodus | `cook-mode` | `chef-hat` |
| Einkauf / Bring! | `shopping` | `shopping-bag` |
| Rezept zum Wochenplan hinzufügen | `plan-recipe` | `calendar-plus` |
| Favorit / Favorit gesetzt | `favorite` / `favorite-selected` | `heart` (Outline / Filled) |
| Dauer | `duration` | `clock` |
| Portionen | `portions` | `users` |
| Weitere Aktionen | `more-actions` | `dots` |
| Einstellungen / Portionsoptionen | `settings` | `settings` |
| Drucken | `print` | `printer` |
| Vorherige Woche | `previous` | `chevron-left` |
| Nächste Woche / Kontoeinstellung öffnen | `next` | `chevron-right` |
| Zurück | `back` | `arrow-left` |
| Menü oder Rezept bearbeiten | `edit` | `pencil` |
| Suche | `search` | `search` |
| Schliessen / Eingabe, Auswahl oder Zusatzartikel entfernen | `close` | `x` |
| Rezept erfassen / Menge erhöhen | `add` | `plus` |
| Menge verringern | `subtract` | `minus` |
| Rezept wechseln | `switch-recipe` | `refresh` |
| Fotografieren | `camera` | `camera` |
| Mediathek | `photo-library` | `photo` |
| Rezept oder importiertes Foto löschen | `delete` | `trash` |
| Rezeptauswahl markiert | `selected` | `check` |
| Originalrezept öffnen | `external-link` | `external-link` |

### Rezeptdetail

- Hauptseiten, Kopfzeile, Rezeptdetail und Kochmodus verwenden dieselbe Grundfarbe `--bg` (#263d30). Im Rezeptdetail deckt diese Farbe den vom Dokument gezeichneten oberen Sicherheitsbereich ab. Die native Statusleiste bleibt Teil der iPhone-Abnahme.
- Zurück links oben, Drei-Punkte-Menü rechts oben. Das vertikale Menü bündelt Bearbeiten, Drucken, Originalrezept und Löschen als Symbole mit zugänglichem Namen und Desktop-Tooltip, sofern die jeweilige Aktion verfügbar ist. Die Löschaktion hat dieselbe Fläche wie die anderen Menüaktionen und ein destruktiv eingefärbtes Papierkorbsymbol. Löschbestätigung und serverseitigen Schutz erhalten.
- Favorit rechts auf Höhe des Rezepttitels, ausschliesslich das Herzsymbol sichtbar; keine sichtbare Buttonfläche, kein Rahmen, kein Schatten, kein Glass-Hintergrund. Bedienbares Steuerelement mit unsichtbarer Touchfläche mindestens 44 × 44 px, zugänglichem Namen, `aria-pressed`, sichtbarem Tastaturfokus und klar erkennbarer gefüllter/ungefüllter Darstellung.
- Die am 25. Dezember 2026 freigegebene Rezeptaktions-Variante B besteht aus drei kompakten, gleichrangig gestalteten Glasschaltflächen in einer horizontalen Aktionsgruppe. Kochmodus direkt erreichbar, mit Tabler-Kochmütze und kurzem Text «Kochmodus» (ohne «starten»); Bring! als reines Symbol, zunächst bestehender Tabler-Einkaufsbeutel, ein offizielles Bring!-Markenzeichen nur nach geklärter zulässiger Verwendung; Einplanen als Tabler-Kalender mit Plus (calendar-plus im lokalen Symbolkatalog). Zugängliche Namen «Bring!» und «Zum Wochenplan hinzufügen», Desktop-Tooltips und bestehende Funktions-/Berechtigungszustände erhalten. Keine dominante ausgefüllte Primäraktion, keine erzwungene volle Breite oder gleich breite Textschaltflächen. Einheitliche Höhe 48 px als Startwert (mindestens 44 × 44 px Touchfläche), runde Symbolbuttons, liegende Pille für Kochmodus, 8 px Abstand, freigegebene Liquid-Glass-Tokens, Fokus und Kontrast. Bei schmaler Breite bzw. Zoom sauber umbrechen statt Inhalt abschneiden. Einplanen öffnet den vorhandenen Planungsdialog, vorhandenes Verbergen bei bereits eingeplantem Rezept und das Bring!-Transferverfahren unverändert. Lange Titel dürfen das bereits akzeptierte Favoritenherz nicht verdrängen. Endgültiger Gesamteindruck bei Geräteabnahme.
- Zutaten, Beschreibung, Zubereitung und Nährwerte verwenden einheitliche Abschnittstitel von 20 px. Der normale Rezepttext misst 16 px. Der Kochmodus behält grössere Zutaten und Zubereitungsschritte. Kontur, Fläche, Transparenz, Weichzeichner, Schatten und Zustände der schwebenden Schaltflächen kommen aus den gemeinsamen CSS-Tokens. Ohne Weichzeichner oder bei reduzierter Transparenz liefert die deckende Fläche den Kontrast. Vorläufige Grössen und Abstände auf die tatsächlichen Komponenten abstimmen. Referenzbilder und iPhone-Checkliste in #69/#71 aktualisieren; die visuelle Geräteabnahme bleibt offen.

### Liquid Glass: freigegebene Zielwerte (24. Dezember 2026, #69/#72)

Fabian hat im interaktiven Einstellmodell folgende Werte ausgewählt. Diese Werte ersetzen die früheren provisorischen Glaseinstellungen. Die persönliche visuelle Abnahme bleibt offen.

| Parameter | Zielwert |
| --- | --- |
| Deckkraft der Glasfläche (Alpha der Tönung) | 50 % |
| Hintergrund-Weichzeichner (backdrop-filter) | 2 px |
| Hintergrund-Farbsättigung | 140 % |
| Deckkraft der Glaskontur | 5 % |
| Deckkraft des Lichtreflexes | 10 % |
| Deckkraft des äusseren Schattens | 75 % |
| Radius der Hauptnavigation | 27 px |
| Deckkraft der aktiven Glasfläche (Alpha der aktiven Tönung) | 30 % |

- Gemeinsame, zentral definierte CSS-Tokens für Glasschaltflächen und Kochbuch-Glasflächen verwenden. Die Werte beziehen sich auf die jeweiligen Farben/Filter, nicht auf die globale `opacity` des Bedienelements; Symbole und Texte bleiben vollständig sichtbar. Der Glasfilter kombiniert `blur(2px) saturate(140%)`. Schattenwert ist der Alpha-Wert des äusseren dunklen Schattens, Lichtreflex der Alpha-Wert des separaten Highlights.
- Die Hauptnavigation (Variante A, zwei reine Symbole) behält in aktivem und inaktivem Zustand dieselbe Form und Grösse. Radius 27 px entspricht bei der vorläufigen Grösse 54 × 54 px einem Kreis. Bei kompakter 48 × 48 px Darstellung Radius auf maximal die halbe Kantenlänge begrenzen, ohne zustandsbedingten Formwechsel. Aktiver Zustand erhält eine unterscheidbare Tönung; `aria-current`, Kontrast, Fokus und erforderliche zugängliche Zustandsinformation beibehalten. Eine zusätzliche sichtbare Form, Markierung oder Kontur ist nicht pauschal freigegeben; bei belegtem Bedarf eine konkrete Lösung gemäss [Agentenrichtlinie](agent-governance.md) zur Freigabe vorlegen. Kein deckender aktiver Button als Standard.
- Die Tönungen aus dem Einstellmodell (RGB 25/48/34 und aktiv 167/205/129) sind Kandidaten für die persönliche iPhone-Abnahme. Der schwarze Schlagschatten verwendet 0 6px 15px. Ein lokaler Kontrastschutz unter der Tönung sichert die Toolbar-Symbole auf hellen Fotos. Die Glasparameter aus der Tabelle gelten weiter.
- Die gespeicherten Parameter sind Gestaltungs-Zielwerte, kein Nachweis der Lesbarkeit. Auf hellen und dunklen Rezeptfotos, gleichförmigen Flächen und in der tatsächlichen Navigation prüfen; Textkontrast mindestens 4.5:1 (grosse Schrift 3:1), erforderliche Bedienindikatoren und Fokus mindestens 3:1. Bei fehlendem Backdrop-Filter oder reduzierter Transparenz eine ausreichend deckende Alternative verwenden, insbesondere bei nicht unterstützten Safari-Versionen. Keine fehlerkaschierende Änderung der Zielwerte; notwendige Abweichungen begründen und zur visuellen Abnahme vorlegen.
- Favoritenherz am Rezepttitel bleibt ausdrücklich ohne sichtbare Buttonfläche oder Glasschatten. Mindest-Touchflächen, Abstände und Tabler-Symbolvorgaben unverändert. Keine globale Übernahme des 27-px-Radius für Karten, Dialoge oder alle anderen Komponenten.
- Vor Veröffentlichung relevante technische Prüfungen gemäss AGENTS.md; Referenzbilder erst nach Umsetzung und persönliche iPhone-Abnahme in Safari und installierter PWA offen. Die separate Definition von Dialog/Seite, Portionen-Pille und kompakten Rezeptaktionen steht in den folgenden beziehungsweise zugehörigen Abschnitten (#71).

> **Klarstellung vom 26. Dezember 2026:** Der in PR #100 eingeführte Strich unter dem aktiven Navigationssymbol sowie die zusätzlichen dunklen Symbolkonturen aus PR #101 sind implementierter Bestand, keine explizit freigegebenen Zielvorgaben. Ihre Gestaltung bleibt zur Entscheidung offen (#69). Dieser Dokumentationsstand ändert die App nicht.

### Seiten, Dialoge und Kontextmenüs (vorläufig freigegeben, 25. Dezember 2026)

Fabian hat die Zuordnung und das Ausblenden der Hauptnavigation auf Unterseiten als erste Umsetzung zur persönlichen Sichtung freigegeben. Die endgültige visuelle und ergonomische Abnahme bleibt offen. Der Verlust schneller Wechsel zwischen Kochbuch und Wochenplan sowie die Daumenerreichbarkeit werden auf dem iPhone ausdrücklich mitgeprüft; bei Bedarf die Navigation später neu beurteilen. Die höhere Glastransparenz ist ebenfalls zu berücksichtigen.

| Typ | Bedienregel | Zugeordnete Ansichten |
| --- | --- | --- |
| A: Hauptseite | Bestehende Symbol-Hauptnavigation, kein Zurück/X | Wochenplan (Tages- und Wochenansicht als Zustände), Kochbuch (Filter/Suche als Zustände) |
| B: Unterseite | Tabler-Zurückpfeil oben links ohne sichtbaren Text; Hauptnavigation zunächst ausblenden | Rezeptdetail, Kochmodus, Rezept erfassen/bearbeiten inkl. Import/Vorschau, Einkauf, Einstellungen, Konto-Unterbereiche (Passwort, Mitglieder/Einladungen, MFA, Planübernahme) |
| C: Dialog | Tabler-X oben rechts ohne sichtbaren Text, Rückkehr zum Auslöser | Mahlzeit planen/bearbeiten, Löschbestätigung, Hilfe/Einführung, kurze Auswahlaufgaben |
| D: Popover | Kein eigener Zurück-/Schliessbutton, erneutes Antippen des Auslösers, Klick ausserhalb oder Escape schliesst | Drei-Punkte-Rezeptmenü und vergleichbare Kontextmenüs |

- Die UX-Rolle ist unabhängig vom technischen HTML-Element. Eine vollflächige Ansicht darf technisch weiterhin ein Dialog sein, wenn die Seitenbedienung, die Historie und der Fokus korrekt funktionieren; kein unnötiger Neuaufbau.
- Unterseiten kehren zur tatsächlichen vorherigen Ansicht zurück: Kochmodus zum Rezept, Rezeptdetail zum Kochbuch oder Wochenplan je nach Ursprung. Suche, Filter, Datum, Mahlzeit, Scrollposition und gegebenenfalls ungespeicherte Entwürfe erhalten. Entwürfe nie stillschweigend verwerfen; vorhandene Speicher-/Abbruch-/Löschsicherungen bleiben.
- Dialoge schliessen per X und geben Fokus zurück; zusätzliche klare Bestätigungs-/Abbruchaktionen (insbesondere bei destruktiven Vorgängen) bleiben erhalten. Browser-/PWA-Zurückverhalten, Tastatur, Safe Areas und zugängliche Namen unbeschrifteter Symbole prüfen. 44 × 44 px Mindest-Touchflächen bleiben verbindlich.
- Auth-Einstieg und Sicherheitsabläufe sind getrennt; kein Rückweg in eine gesperrte App, keine Auth-/Backend-Änderung. Druckvorschau ist eine Browserfunktion.
- Separate Zielwerte für texttragende Glasflächen (z.B. Rezeptkartentitel) erst nach Sichtung entscheiden, falls die einheitlichen Liquid-Glass-Werte aus PR #95 nicht genügen. Keine vorzeitige Festlegung anderer Werte.

### Stepper für Portionen und Mengen (freigegeben, 25. Dezember 2026, #71)

- Eine wiederverwendbare, liegende Pille mit zwei unabhängigen semantischen Druckflächen (Minus links, Plus rechts) und statischem, zentriertem Wert samt Einheit. Keine sichtbaren Trennlinien oder separaten Buttonrahmen. 52 px Höhe als Startwert zur Geräteabnahme; beide Druckflächen mindestens 44 × 44 CSS-Pixel. Vollständig abgerundete Form, Tabler-Symbole (1.5 px Strichstärke), gemeinsame Glass-Tokens; Kontrast und Fokus erhalten.
- Die Breite richtet sich nach der jeweiligen Komponente und dem verfügbaren Platz. Die Werte stehen in einer stabilen mittleren Spalte und verwenden tabellarische Ziffern. Ausgangsbreiten sind 216 px im Rezept und Kochmodus, 160 px im Mahlzeitendialog und 144 px im Haushalt.
- Parameter: aktueller Wert, Minimum, Maximum, Schrittweite, Einheit und deaktivierter Zustand. Bestehende fachliche Grenzwerte, Schrittweiten, Rundung, Validierung und Speichervorgänge unverändert. Rezeptportionen wie bisher in 0.5-Schritten; Personenzahlen und andere Mengen mit ihrer jeweils zulässigen Schrittweite. Für Felder, die bisher direkte Eingabe grosser Werte unterstützen, diese nicht ohne gleichwertige Alternative entfernen. Komponente für Kochmodus, Rezeptdetail und weitere passende bestehende Mengensteuerungen wiederverwenden.
- Einmaliges Antippen verändert den Wert genau einmal. Gedrückthalten startet nach kurzer Verzögerung die Wiederholung; zunächst 400 ms Verzögerung und 150 ms Intervall als vorgeschlagene, anpassbare Testwerte, keine Beschleunigung nötig. Loslassen, Verlassen/Abbrechen der Druckgeste, Pointer-Cancel, Fokus-/Sichtbarkeitsverlust, Deaktivierung, Grenzwert oder Entfernen der Komponente stoppen die Wiederholung zuverlässig. Keine zusätzlichen Zählschritte durch nachlaufendes Click-Ereignis, keine ungewollten Änderungen beim Scrollen oder bei langem Druck. Keine zusätzlichen Server-Schreibvorgänge allein durch die Wiederholung; bestehende Speicherlogik beibehalten.
- Sichtbares Druckfeedback: nur die gerade betätigte Minus-/Plus-Druckfläche lokal aufhellen, unmittelbar beim Drücken, während des Haltens beibehalten und beim Loslassen zurücksetzen. Kein globaler Helligkeits-/Formwechsel der Pille, kein erforderlicher Bewegungseffekt, Symbolkontrast und sichtbarer Tastaturfokus erhalten; auch deaktivierte Endzustände klar erkennbar. Intensität der Aufhellung bei der visuellen Abnahme beurteilen. Gleiche Druckfeedback-Idee als Kandidat für andere Glasschaltflächen, dort keine pauschale Umstellung vor entsprechender Definition.
- Zugängliche Namen für Minus/Plus, verständliche Ausgabe des aktuellen Werts, Tastatur- und Screenreader-Bedienung, lokale Dezimaldarstellung und Grenzen prüfen. Tests für einzelne Schritte, gehaltene Wiederholung, sofortigen Stopp, Mindest-/Höchstgrenzen, Dezimalmengen, deaktivierte Zustände und unveränderte Portions-/Restenlogik. Echte iPhone-Abnahme bleibt offen.

### Relative Wochenaktionen (freigegeben, 25. Dezember 2026, #71)

- «Wochenansicht» öffnet die Wochenübersicht der gerade angezeigten Woche, ohne den Wochenversatz zu verändern. «Nächste Woche planen» öffnet die unmittelbar darauffolgende Woche relativ zur gerade angezeigten Woche, nicht relativ zum heutigen Gerätedatum. In der Folgewoche den ersten Tag der individuell konfigurierten Woche auswählen.
- Jede Woche enthält genau sieben aufeinanderfolgende lokale Kalendertage. Konfigurierter Wochenbeginn, Datum und Jahr bleiben korrekt; keine stillschweigende Umstellung auf Montag. Beispiel bei Donnerstag als Wochenbeginn: 31.12.2026 bis 06.01.2027, Folgewoche 07.01. bis 13.01.2027. Einkauf/Druck bleiben auf die jeweils dargestellte Woche bezogen.
- Regressionstests: aktueller, vergangener und zukünftiger Wochenversatz; wiederholte Folgewoche; alle sieben Wochenstart-Einstellungen; Jahres-/Monatswechsel, Schaltjahr, lokale Zeit und Sommerzeit; Wechsel Tages-/Wochenansicht und Rückkehr, Auswahl und Planinhalt, Einkauf/Druck. Keine Änderung vorhandener Plan- oder Haushaltsdaten. Gemeldeten ungewöhnlichen Zeitraum 21.12.–06.01. separat nachstellen; keine Ursache ohne Nachweis behaupten.

### Abnahme der nächsten Iteration

Stand 25. Dezember 2026: Die persönliche Geräteabnahme hat begonnen; das freistehende Favoritenherz ist gestalterisch akzeptiert (#71). Die neue Seiten-/Dialogregel und die Glaswerte sind zur ersten Umsetzung freigegeben, die definitive Geräteabnahme bleibt offen. Die folgenden Schritte nach tatsächlicher Umsetzung und Prüfung einzeln nachführen. Die ausstehende visuelle Abnahme blockiert die freigegebene technische Umsetzung und Veröffentlichung nicht, sofern alle erforderlichen automatisierten Prüfungen erfolgreich sind und keine sicherheitsrelevante Geräteprüfung fehlt.

- [ ] Herz rechts beim Rezepttitel: sichtbar nur als Symbol, Favoritenstatus umschaltbar, auch mit langem Titel; Touchfläche und Fokus geprüft.
- [ ] Drei-Punkte-Menü: verfügbare Aktionen, Löschschutz, Rückfokus; Kochmodus, Bring! und Einplanen bleiben funktional erreichbar.
- [ ] Einheitliche Tabler-Symbole in den vorhandenen Ansichten; keine externe Ladeabhängigkeit, Lizenzhinweis vorhanden, Katalog vollständig für eingesetzte Symbole.
- [ ] Grössen und Abstände an echten Komponenten prüfen: Hauptnavigation, Kopfaktionen, Rezeptdetail, Inline-Symbole; kleine/volle Breiten, Portrait/Landscape, Desktop, 200 % Zoom.
- [ ] Automatisierte UI- und Regressionstests, Referenzscreenshots, technische Veröffentlichung und Liveprüfung gemäss AGENTS.md; anschliessend persönliche iPhone-Abnahme in Safari und installierter PWA. Keine endgültige Grössenfreigabe oder Geräteabnahme vorwegnehmen.
