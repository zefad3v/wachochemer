# Referenzkandidaten: Rezeptaktionen und Glasflächen

**Referenzkandidaten zur persönlichen Abnahme.** Die Bilder zeigen den Stand `108c1ba358577c734bb7636d90221872b308932e` (Basis `53b817e`).

Aufgenommen am 25. Dezember 2026 mit Chromium 156.0.8078.79 (Blink), Playwright 1.58.2, Pixeldichte 1, Sprache de-CH, Zeitzone Europe/Zurich und fixierter Browserzeit 16. Dezember 2026, 17:00 Uhr. Reduzierte Bewegung war aktiviert. Der lokale Browserlauf verwendet ein synthetisches Konto, synthetische Haushaltsrezepte und öffentliche Beispielrezepte aus dem Repository. Das Fotogericht verwendet eine verkleinerte JPEG-Fassung des Demo-Bildes.

| Ansicht / Zustand | 340 × 800 | 390 × 844 | 844 × 390 | 768 × 1024 | 1280 × 800 |
| --- | --- | --- | --- | --- | --- |
| Rezeptdetail, langer Titel, ohne Foto | [Bild](schmal-lang.webp) | [Bild](portrait-lang.webp) | [Bild](landscape-lang.webp) | [Bild](tablet-lang.webp) | [Bild](desktop-lang.webp) |
| Rezeptdetail, kurzer Titel | – | [Bild](portrait-kurz.webp) | – | – | – |
| Rezeptdetail mit Foto | – | [Bild](portrait-foto.webp) | – | – | – |
| Rezeptdetail mit sehr flachem Foto | – | [Bild](portrait-flachbild.webp) | [Bild](landscape-flachbild.webp) | – | – |
| Rezeptdetail mit Tastaturfokus | – | [Bild](portrait-fokus.webp) | – | – | – |
| Kochbuch, Bild- und Platzhalterkarten | – | [Bild](portrait-kochbuch.webp) | – | – | – |
| Kochbuch, künstlich reinweisse Bilder für Kontrastprüfung | – | [Bild](portrait-weiss-kontrast.webp) | – | – | – |
| Kochbuch, simulierte reduzierte Transparenz | – | [Bild](portrait-reduzierte-transparenz.webp) | – | – | – |

Die Aufnahme bei [640 × 400 CSS-Pixeln](zoom200-lang.webp) zeigt die Layoutannäherung. Der separate Funktionstest nutzte den Browserzoom im isolierten Chromium-Profil. Bei 200 % blieben 640 × 356 CSS-Pixel sichtbar, die Rezeptaktionen waren 48 CSS-Pixel hoch. Menü, Kochmodus und Rückweg blieben bedienbar. App und Rezeptdetail passten horizontal in das Fenster.

Der Aufnahmebefehl lautet `PLAYWRIGHT_MODULE=/pfad/zu/playwright/index.mjs CHROMIUM_PATH=/pfad/zu/chromium SCREENSHOTS=/tmp/ui-bilder node tests/issue71-actions-visual.mjs`. `WHITE_IMAGE=1` simuliert weisse Kartenbilder; `REDUCED_TRANSPARENCY=1` setzt die Medienpräferenz über CDP. `FLAT_IMAGE=1 DETAIL_ONLY=1` setzt das sehr flache Bild ein. Für den Altstand kann `APP_ROOT` auf einen Checkout von `53b817e` zeigen. Die Bildfixtures wurden aus `prototype/assets/demo/pumpkin-soup.webp` erzeugt. Der Herkunftshinweis des Demo-Bildes gilt für beide.

Weitere Zustände aus demselben synthetischen Lauf

| Ansicht / Zustand | 390 × 844 | 844 × 390 | 1280 × 800 |
| --- | --- | --- | --- |
| Tagesplan und Hauptnavigation | [Bild](portrait-tag.webp) | [Bild](landscape-tag.webp) | [Bild](desktop-tag.webp) |
| Wochenplan | [Bild](portrait-woche.webp) | [Bild](landscape-woche.webp) | [Bild](desktop-woche.webp) |
| Einkauf, leerer Zeitraum | [Bild](portrait-einkauf.webp) | [Bild](landscape-einkauf.webp) | [Bild](desktop-einkauf.webp) |
| Einstellungen und Haushaltsmengen | [Bild](portrait-einstellungen.webp) | [Bild](landscape-einstellungen.webp) | [Bild](desktop-einstellungen.webp) |
| Rezepteditor | [Bild](portrait-editor.webp) | [Bild](landscape-editor.webp) | [Bild](desktop-editor.webp) |
| Rezeptmenü geöffnet | [Bild](portrait-menue.webp) | [Bild](landscape-menue.webp) | [Bild](desktop-menue.webp) |
| Löschbestätigung | [Bild](portrait-loeschen.webp) | [Bild](landscape-loeschen.webp) | [Bild](desktop-loeschen.webp) |
| Kochmodus | [Bild](portrait-kochen.webp) | [Bild](landscape-kochen.webp) | [Bild](desktop-kochen.webp) |
| Portionen, Plus gedrückt | [Bild](portrait-stepper-gedrueckt.webp) | [Bild](landscape-stepper-gedrueckt.webp) | [Bild](desktop-stepper-gedrueckt.webp) |

## Technische Prüfung

- Visuelle Prüfung mit fünf Geräteformaten und einer zusätzlichen 640-Pixel-Ansicht. Die Rezeptaktionen messen 48 px mit 8 px Abstand. Bei künstlich reinweissen Kochbuchbildern ergaben die hellsten gemessenen Bildpunkte hinter dem Text rund 6.6:1 für Metadaten und 7.8:1 für den Titel. Der Nachtest bestätigte die lokale Bildabdunklung unter der Beschriftung bei unveränderten Glas-Tokens.
- Das sehr flache synthetische JPEG misst 640 × 12 px und wurde im Porträt 7.31 px hoch angezeigt. Im Stand `53b817e` überlagerten die Kopfaktionen den Titelbereich. Die Umsetzung reserviert im Hoch- und Querformat die volle Toolbarhöhe von 72 px vor dem Titelbereich. [Review-Hinweis aus PR #94](https://github.com/zefad3v/wachochemer/pull/94#discussion_r5029813258)
- Browser-Zurück führte vom Kochmodus zum Rezept und vom Rezept zum vorherigen Kochbuch mit Suche und Fokus zurück. Der Rezepteditor respektierte den abgelehnten Verwerfentscheid. Der Mahlzeitendialog stellte den Entwurf beim erneuten Öffnen aus demselben Kontext in der laufenden Sitzung wieder her.
- Bei Donnerstag als Wochenbeginn zeigte der Browser den 31.12.2026 bis 06.01.2027. Die Folgeaktion wählte den 07.01. bis 13.01.2027. Schaltjahr und beide Zürcher Zeitumstellungen bestanden. Der Druck enthielt jeweils sieben Zeilen, der Einkauf startete und endete am Datum der gezeigten Woche. Den gemeldeten Zeitraum 21.12.–06.01. konnten wir mit diesen Testdaten nicht nachstellen.
- Implementierung GPT-6.2 Sol Medium, visuelle Prüfung GPT-6.1 Terra Medium, funktionale QA GPT-6 Luna Low. Drei direkte Subagenten, Tiefe eins. Der Hauptagent übernahm Markup, CSS, Integration und Veröffentlichung. Seine genaue Modellvariante und Reasoning-Stufe waren nicht ausgewiesen. Der visuelle Nachtest folgte auf eine Korrekturrunde für Bildkontrast.

## Persönliche iPhone-Abnahme

In Safari und in der installierten PWA prüfen, jeweils im Hoch- und Querformat. Für Löschaktionen und Änderungen an einem Plan einen Testhaushalt verwenden.

- [ ] Auf Wochenplan und Kochbuch Form, aktive Markierung und Glaswirkung prüfen. Auf Bildern sowie gleichförmigem Hintergrund lesen. Beim Wechsel zwischen Haupt- und Unterseiten besonders Daumenerreichbarkeit und den zusätzlichen Rückweg beurteilen.
- [ ] Im Rezept mit langem Titel, mit normalem und sehr flachem Bild sowie ohne Bild prüfen, ob Zurück, Menü und Herz erreichbar bleiben. Beim Scrollen und Drehen auf Überlagerungen achten. Das bereits gestalterisch akzeptierte Herz im gefüllten und ungefüllten Zustand prüfen.
- [ ] Drei-Punkte-Menü zweimal antippen und ausserhalb schliessen. Korrekte Aktionen für mitgelieferte und eigene Rezepte prüfen. Löschbestätigung abbrechen und Rückweg prüfen. Kochmodus, Bring!-Einstieg und Einplanen öffnen und zum Rezept zurückkehren.
- [ ] Minus und Plus einzeln antippen, gedrückt halten, loslassen und den Finger zum Scrollen bewegen. Auf lokalen Druckeffekt, sofortigen Stopp, Dezimalwerte, Grenzzustände und direkte Mengeneingabe achten.
- [ ] Ein Rezept aus einer gefilterten und gescrollten Kochbuchansicht öffnen. Von Kochmodus, Rezepteditor, Einstellungen, Konto-Unterseite und Einkauf zurückkehren. Suche, Filter, Scrollposition und Entwurf prüfen. Die Hauptnavigation sollte auf Unterseiten ausgeblendet sein.
- [ ] Eine frühere bzw. künftige Woche wählen. Wochenansicht, wiederholte Folgeaktion, Rückkehr zum Tag sowie Einkaufszeitraum und Druck prüfen. Bei erneutem Auftreten des gemeldeten Datumsbereichs das Datum, den Wochenbeginn und die vorangehenden Aktionen festhalten.
