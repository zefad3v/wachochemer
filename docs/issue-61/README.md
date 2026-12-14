# Abnahme des mobilen Fotoimports

Der Fehler auf `main@e394462` entstand beim erneuten JPEG-Kodieren im Browser, vor dem Aufruf der Edge Function. Das Limit von 20 MiB gilt für die gewählte Originaldatei. Für den Versand stehen pro Seite 1 400 000 Zeichen einschliesslich Data-URL-Präfix und Base64-Kodierung zur Verfügung. Die gemeldeten 908 447 Bytes des iPhone-Fotos beschreiben deshalb nur den Eingang. Die Messreihe verwendet ausschliesslich generierte Testseiten.

## Reproduktion und Ergebnis

Chromium 156 kodierte vier hochformatige JPEGs mit einem projekteigenen Gerichtbild, reproduzierbarem Bildrauschen und klein gesetztem Rezepttext. Die Spalte «Bisher» zeigt die letzte Kodierung auf `main` als Data-URL-Zeichen. Der neue Import hält zuerst die Auflösung und wählt die höchste passende der getesteten JPEG-Qualitäten. Reicht das nicht, berechnet er die nächste Auflösung aus der gemessenen Bytezahl und zeichnet erneut aus dem Original. Bei 1440 px langer Kante endet die Verkleinerung. Kleinere Vorlagen bleiben in ihrer Ausgangsauflösung.

| Eingang in Pixeln | JPEG-Bytes | Bisher | Neue Ausgabe in Pixeln | JPEG-Qualität | Data-URL-Zeichen |
| --- | ---: | --- | --- | ---: | ---: |
| 1152 × 1536 | 1 054 830 | 1 194 891, angenommen | 1152 × 1536 | 0,85 | 1 194 891 |
| 1920 × 2560 | 2 892 834 | 2 592 311, abgewiesen | 1473 × 1964 | 0,78 | 1 307 275 |
| 3024 × 4032 | 7 112 988 | 2 193 323, abgewiesen | 1619 × 2158 | 0,72 | 1 351 335 |
| 2448 × 3264 | 4 680 907 | 2 197 363, abgewiesen | 1617 × 2156 | 0,72 | 1 352 919 |

Bei allen drei Abweisungen war die bisherige letzte Qualitätsstufe 0,78. Alle vier neuen Ausgaben bestanden den JPEG-Prüfer der Edge Function. Der vollständige JSON-Body aller vier Seiten mit Haushalts-UUID belegte 5 206 530 von 5 604 096 Bytes. Tesseract 5.5 las aus jedem optimierten JPEG den Titel und die Zutatenzeilen für 800 g Rosenkohl, 350 g Spaghetti und ¾ TL Salz. Der Test vergleicht die erkannten Mengen über die Mengenlogik der App. Die Antwort des KI-Importdienstes ist im Browserablauf simuliert.

## Bedienung und Wiederholung

![Fotoimport bei 390 Pixeln mit einer bereiten Rezeptseite](fotoimport-390.jpg)

Der Browserablauf prüft Kamera- und Dateieingabe, Miniaturen, Entfernen, vier gleichzeitige Seiten, den fünften Auswahlversuch, ein falsches Dateiformat und eine Originaldatei oberhalb von 20 MiB. Bei einem simulierten Kodierfehler bleiben die drei erfolgreichen Seiten erhalten. Nach «Erneut versuchen» ist auch die vierte bereit. Der Ablauf prüft ausserdem den manuellen Modus, Providerfehler und Wiederholung, Bildausschnitt, Vorschau, Speichern und Abbrechen.

Für die Reproduktion Playwright, Chromium und Tesseract mit englischen Sprachdaten installieren. `CHECK_OCR=1 node tests/issue59-browser.mjs` prüft die aktuelle Version. Mit `SIZE_BASELINE=1 APP_ROOT=/pfad/zum/checkout-von-e394462 node tests/issue59-browser.mjs` misst derselbe Test den alten Kodierpfad. Bei externer Playwright- oder Chromium-Installation gelten `PLAYWRIGHT_MODULE` und `CHROMIUM_PATH`. Die Konsole gibt für die Testbilder Abmessungen, Bytes, Qualität und kodierte Länge aus.

## Geräteabnahme

Automatisiert geprüft wurden Chromium-Fenster mit 390 × 844, 768 × 1024, 1280 × 800 und 844 × 390 Pixeln. Die Abnahme mit Kamera und Mediathek auf einem echten iPhone, mit HEIC im dortigen Decoder und in der installierten PWA steht aus. Ebenso offen ist die Erkennung durch das produktive KI-Modell. Beim Test fielen keine KI-Kosten an.
