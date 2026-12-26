# Vier UI-Korrekturen nach dem iPhone-Feedback

**Vorher/Nachher zur persönlichen Sichtung.** Die Vorher-Aufnahmen zeigen Release `83ad42e`. Die Nachher-Aufnahmen zeigen Commit `639ecdd96f2b26c5d0dd0ffae9ec78b6c6f893ca`. Die Aufnahmen stammen aus Chromium unter Linux mit synthetischem Haushalt und lokaler Bild-Fixture. Die native iPhone-Statusleiste und die endgültige Farbwirkung stehen zur persönlichen Abnahme aus. [Freigegebener Korrekturauftrag](https://github.com/zefad3v/wachochemer/issues/71#issuecomment-8072532588)

## Aufnahmen

Die Vergleichsbilder verwenden Chromium 156.0.8078.79 und eine feste Browserzeit mit demselben synthetischen Haushalt aus `tests/issue71-browser.mjs`.

| Ansicht | Viewport in CSS-Pixeln | Vorher | Nachher |
| --- | --- | --- | --- |
| Wochenplan und Symbolnavigation | 390 × 844 | [Bild](vor-iphone-portrait-wochenplan.webp) | [Bild](nach-iphone-portrait-wochenplan.webp) |
| Rezeptdetail mit Portionen-Pille | 390 × 844 | [Bild](vor-iphone-portrait-rezept.webp) | [Bild](nach-iphone-portrait-rezept.webp) |
| Rezeptdetail mit Portionen-Pille | 844 × 390 | [Bild](vor-iphone-landscape-rezept.webp) | [Bild](nach-iphone-landscape-rezept.webp) |
| Kochmodus mit gemeinsamer Grundfläche | 390 × 844 | – | [Bild](nach-iphone-portrait-kochmodus.webp) |
| Symbolnavigation vor synthetisch weisser Fläche | 390 × 844 | – | [Bild](nach-iphone-portrait-navigation-weiss.webp) |

## Technische Prüfung

- Die neue Browserprüfung scheitert im Ausgangsstand an den unterschiedlichen Flächenfarben. Mit der Korrektur haben Dokument, Kopfzeile, Rezeptdetail und Kochmodus denselben RGB-Wert 38/61/48 (`#263d30`). Die echte Browser-Zurück-Funktion stellt die vorherige Ansicht und den Auslöserfokus wieder her.
- Bei simuliertem oberen Web-Sicherheitsbereich von 47 px zeigte dessen Fläche vor und nach dem Scrollen über ein weisses Foto sowie nach dem Schliessen die gemeinsame Grundfarbe. Theme-Meta, Viewport und PWA-Manifest verwenden ihre bisherigen Werte. Die Ursache der vom iPhone gemeldeten nativen Verfärbung bleibt offen.
- Der Rezept-Stepper behält Breite und Tastenpositionen beim Wechsel zwischen Einzelportion, ganzen und halben Portionen. Die Browserprüfung umfasst 999.5 → 1000 beim Gedrückthalten, den Grenzzustand, Komma-Eingabe im Mahlzeitendialog und die Grenze 100 im Haushalt. Beim echten 200-Prozent-Chromium-Zoom blieben 640 × 356 CSS-Pixel sichtbar. Die Druckflächen blieben mindestens 44 × 44 CSS-Pixel gross.
- Die Glasflächen verwenden die Modellfarben RGB 25/48/34 und aktiv RGB 167/205/129. Alpha, Blur, Sättigung, Kontur, Lichtreflex und Schatten folgen der Freigabe. Die Icons auf einem synthetisch weissen Rezeptfoto erreichten in der Toolbar gemessen 3.81:1 im Standardzustand und 3.54:1 bei geöffnetem Menü. Im unabhängigen Review fiel das inaktive Navigationssymbol über Weiss auf. Nach einer Korrekturrunde lag der Kontrast der dunklen Symbolkante zur hellen Glasfläche bei rund 6:1 im Ruhezustand und 15:1 im aktiven Zustand. Der Browser prüfte auch die deckende Variante mit reduzierter Transparenz.
- Die Regression bestand bei 340 × 800, 390 × 844, 844 × 390, 768 × 1024 und 1280 × 800 sowie nach Rotation und wiederholter Rückkehr. 107 Node-Tests und sieben SQL-Suiten bestanden. Die bestehenden Produktions- und Online-DOM-Suiten liefen mit synthetischen Daten.
- GPT-6.2 Sol Medium implementierte die Korrekturen. GPT-6.1 Terra Medium prüfte die Darstellung unabhängig. Der Hauptagent übernahm Funktions-QA und Release. Zwei direkte Subagenten, Tiefe eins. Die genaue Modellvariante und Reasoning-Stufe des Hauptagenten waren nicht ausgewiesen.

## Persönliche iPhone-Abnahme

- [ ] In Safari und in der installierten PWA vom Wochenplan ein Rezept öffnen und zurückgehen. Den Bereich mit Uhrzeit, Mobilfunk und Batterie beobachten. Den Ablauf wiederholen und mit Kochmodus, normalem oder flachem Bild, fehlendem Bild und Rotation vergleichen.
- [ ] Die Glaswirkung der aktiven und inaktiven Schaltflächen auf grünem Grund und auf hellen oder dunklen Fotos beurteilen. Beim zweiten Antippen des Rezeptmenüs auch Lesbarkeit und Rückweg prüfen.
- [ ] Ganze und halbe Portionen antippen und danach gedrückt halten. Prüfen, ob die Pille und die beiden Druckflächen an ihrer Position bleiben. Beim Loslassen und Scrollen muss die Wiederholung stoppen.
