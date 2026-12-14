# Browserabnahme zu Issue #59

Chromium mit synthetischem Rezept und simuliertem Haushalt. Die Aufnahmen vergleichen `main` bei `ad42d98` mit dem Fotoimport. Die bisherige Vorschau wurde über den Textimport geöffnet. Die neue Vorschau wurde über zwei ausgewählte Bilddateien geöffnet. Der Test simuliert die Antwort des Importdienstes.

| Fenster | Tagesansicht | Wochenansicht | Importvorschau |
| --- | --- | --- | --- |
| 390 × 844 | [Vorher](vor-390-day.jpg) · [Nachher](nach-390-day.jpg) | [Vorher](vor-390-week.jpg) · [Nachher](nach-390-week.jpg) | [Vorher](vor-390-vorschau.jpg) · [Nachher](nach-390-vorschau.jpg) |
| 768 × 1024 | [Vorher](vor-768-day.jpg) · [Nachher](nach-768-day.jpg) | [Vorher](vor-768-week.jpg) · [Nachher](nach-768-week.jpg) | [Vorher](vor-768-vorschau.jpg) · [Nachher](nach-768-vorschau.jpg) |
| 1280 × 800 | [Vorher](vor-1280-day.jpg) · [Nachher](nach-1280-day.jpg) | [Vorher](vor-1280-week.jpg) · [Nachher](nach-1280-week.jpg) | [Vorher](vor-1280-vorschau.jpg) · [Nachher](nach-1280-vorschau.jpg) |
| 844 × 390 | [Vorher](vor-844-day.jpg) · [Nachher](nach-844-day.jpg) | [Vorher](vor-844-week.jpg) · [Nachher](nach-844-week.jpg) | [Vorher](vor-844-vorschau.jpg) · [Nachher](nach-844-vorschau.jpg) |

Unterhalb von 360 px prüft der Browserlauf zusätzlich das Öffnen der Wochenaktionen, Escape mit Fokusrückgabe und den Wechsel zum Einkauf. Die bestehende Produktionsprüfung deckt Wochenwechsel und einseitigen Druck ab.

Für eine Wiederholung `node tests/issue59-browser.mjs` mit den gleichen Playwright- und Chromium-Einstellungen wie bei `tests/production-browser.mjs` ausführen. `SCREENSHOTS` setzt das Ausgabeverzeichnis. Für den Vergleichslauf `BASELINE=1` und `APP_ROOT` auf einen Checkout von `ad42d98` setzen.

Die Geräteabnahme auf iOS bleibt offen, insbesondere HEIC-Dekodierung, Kameraauswahl, Rotation und installierte PWA. Bildlesbarkeit und Erkennung des Rosenkohl-Spaghetti-Beispiels durch das konfigurierte Live-Modell sind separat zu prüfen.
