# Visuelle Referenzkandidaten für #71 und #72

Die [Vorher/Nachher-Aufnahmen vom 26. Dezember 2026](2026-12-26-iphone/README.md) dokumentieren die gezielte iPhone-Korrektur. Die [Referenzkandidaten vom 25. Dezember 2026](2026-12-25-actions/README.md) zeigen die gemeinsame Iteration nach Gerätefeedback und enthalten die Checkliste für das iPhone. Die [Referenzkandidaten vom 23. Dezember 2026](2026-12-23-tabler/README.md) zeigen die Tabler-Symbole und die neue Rezeptansicht. Die nachfolgenden Aufnahmen zeigen den Stand vom 17. Dezember 2026.

**Freigabestatus aller Bilder: zur Abnahme vorgelegt.** Erst nach gemeinsamer Abnahme in #69 gelten die Bilder als Soll-Referenzen.

- Aufnahme am 17.12.2026 vom App-Stand `a18c3f4b53c5d2f42e4d52d60284baacfd69726f`. Der umbasierte PR-Commit `e961ebeb1abfb11ee24f2a0aed94249dd025a3e7` hat denselben Git-Dateibaum (`b1d73a432d617b7361afcfca10ff5bd9a869b8ff`).
- Playwright 1.52.0 mit Chromium 156.0.8078.79 (Blink, Linux x86_64).
- Georgia und Systemschrift mit den lokalen Fallbacks Noto Serif und OpenAI Sans.
- Fixierte Browserzeit 16.12.2026, 17:00 Uhr (Europe/Zurich), Sprache de-CH, Pixeldichte 1 und reduzierte Bewegung. Playwright speichert die sichtbaren Viewports, die WebP-Dateien sind verlustfrei exportiert.
- Synthetischer Haushalt mit zwei eigenen Rezepten, einem künstlich erzeugten Rezeptbild und einem simulierten mitgelieferten Rezept. Die Beispielwoche enthält geplante und freie Mahlzeiten sowie Resten. Konto und Katalog stammen aus lokalen Testantworten. Die Fehleraufnahme simuliert HTTP 503 beim Laden des Rezeptverzeichnisses.

| Ansicht und Zustand | Portrait 390 × 844 | Landscape 844 × 390 | Desktop 1280 × 800 |
| --- | --- | --- | --- |
| Tagesansicht mit verplantem Haushaltsrezept und Wochenaktionen | [Bild](portrait-tagesansicht.webp) | [Bild](landscape-tagesansicht.webp) | [Bild](desktop-tagesansicht.webp) |
| Wochenansicht mit sieben Tagen, Mittagessen und Abendessen | [Bild](portrait-wochenansicht.webp) | [Bild](landscape-wochenansicht.webp) | [Bild](desktop-wochenansicht.webp) |
| Fokus auf Kochbuch bei aktivem Wochenplan | [Bild](portrait-navigation-fokus.webp) | [Bild](landscape-navigation-fokus.webp) | [Bild](desktop-navigation-fokus.webp) |
| Kochbuch mit synthetischen eigenen und mitgelieferten Rezepten | [Bild](portrait-kochbuch.webp) | [Bild](landscape-kochbuch.webp) | [Bild](desktop-kochbuch.webp) |
| Keine passenden Rezepte nach Suche | [Bild](portrait-kochbuch-leer.webp) | – | – |
| Rezeptdetail mit langem Titel und synthetischem Rezeptbild | [Bild](portrait-rezeptdetail.webp) | [Bild](landscape-rezeptdetail.webp) | [Bild](desktop-rezeptdetail.webp) |
| Rezeptdetail nach Scrollen mit Abschnittsreihenfolge und Nährwerten | [Bild](portrait-rezeptabschnitte.webp) | [Bild](landscape-rezeptabschnitte.webp) | [Bild](desktop-rezeptabschnitte.webp) |
| Geöffnete Rezeptaktionen mit destruktiv gekennzeichneter Löschaktion | [Bild](portrait-rezept-loeschmenue.webp) | – | – |
| Löschbestätigung mit vollständigem Rezepttitel | [Bild](portrait-rezept-loeschdialog.webp) | – | – |
| Löschen eines im Wochenplan verwendeten Rezepts durch simulierte Dienstantwort abgelehnt | [Bild](portrait-rezept-loeschfehler.webp) | – | – |
| Kochmodus mit Zutaten und Zubereitung | [Bild](portrait-kochmodus.webp) | [Bild](landscape-kochmodus.webp) | [Bild](desktop-kochmodus.webp) |
| Editor mit synthetischem Rezept und ausgefüllten Feldern | [Bild](portrait-rezepteditor.webp) | [Bild](landscape-rezepteditor.webp) | [Bild](desktop-rezepteditor.webp) |
| Einstellungen mit synthetischem Haushaltsprofil | [Bild](portrait-einstellungen.webp) | [Bild](landscape-einstellungen.webp) | [Bild](desktop-einstellungen.webp) |
| Unter die Rezeptkachel gescrollte Tagesansicht im Querformat | – | [Bild](landscape-tagesansicht-aktionen.webp) | – |
| Rezeptverzeichnis nicht verfügbar (synthetische HTTP-503-Antwort) | [Bild](portrait-kochbuch-fehler.webp) | – | – |

Zusätzliche Funktionsprüfungen erfolgten bei 340 px, auf dem Tablet mit 768 × 1024 px und bei 200 % Chromium-Seitenzoom. Sichere Bildschirmränder im Hoch- und Querformat wurden in Chromium simuliert. Die Abnahme auf echtem iPhone mit Safari und installierter PWA steht aus.

Die Referenz für den Einkaufstransfer gehört zur Abnahme von #73.
