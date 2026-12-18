# Roadmap

Stand 22. November 2026. [Produktiver Alpha-Betrieb](production.md).

## Implementiert

- M1 bis M4 mit Rezeptkatalog, Datumsschlüsseln, Portionen und Restenlogik.
- M5 Zutatenaggregation und manuelle Zusatzartikel.
- M6 Einkaufsvorschau und geführte Einzelübergabe öffentlicher Rezepte an Bring!.
- M7 installierbare PWA mit erhaltenem technischem Pfad und Ladeanimation.
- M8 private Haushaltsrezepte, Bearbeiten, Bildlink, Linkimport und KI-Import mit Kontrollvorschau. Mengenbereiche, Bund und optionale Aktivzeit.
- M9 gemeinsamer Haushalt, Einladungsversand, E-Mail und Passwort, optionaler TOTP, Revisionskonflikte und Einladungsvorschau.
- M10 GitHub Pages als Frontend und zugeordnetes Supabase-Projekt als Backend.
- M0 fortlaufende Geräteabnahme. Suche, Glasnavigation, Gesten und kompakter Menüeditor sind umgesetzt und brauchen iPhone-Rückmeldung.

## Rezeptnährwerte

Die Übernahme vorhandener Werte und deren manuelle Pflege sind kostenlose Basisfunktionen. Der strukturierte Linkimport nutzt dafür keine KI. Beim Text- und Fotoimport läuft die Extraktion im bestehenden Aufruf. Für die automatische Berechnung aus Zutaten bleiben Datenquellen, Qualität und Kosten separat zu evaluieren. Geschätzte Werte benötigen dann eine eigene Herkunftskennzeichnung.

Nährwerte für kombinierte Mahlzeiten aus PR #53, Nährwertfilter, Wochenübersichten und Ernährungstracking sind spätere Möglichkeiten. Die Nährwerte dieses Pakets bleiben im Rezept und seiner Importvorschau.

## Als Nächstes prüfen

1. Aktuelles Release auf echtem iPhone in Safari und als installierte App abnehmen. Glas, Suchzeile, Datumsfeld, Tastatur, Gesten und Rotation beachten.
2. Alltagstest mit zwei Konten, parallelen Änderungen und neuen Rezepten fortsetzen.
3. Bei wachsendem Katalog die aktuelle schrittweise Rezeptauswahl auf Suchgeschwindigkeit und Bedienbarkeit prüfen.
4. Vor breiter öffentlicher Freigabe Backup, Wiederherstellung, Registrierung und Kostenlimits konkret abnehmen.

## Offen

Die produktive Freischaltung des in #81 synthetisch erprobten Bring!-Sammeltransfers braucht einen sicheren HTML-Endpunkt und die Dienstabnahme gemäss #73. Händleraktionen sind M11 und separate Recherche. Weitere Sprachen, öffentliche Rezeptredaktion in der App und eine eigene Domain sind spätere Entscheidungen. Offline-Schreibbetrieb ist nicht vorgesehen.
