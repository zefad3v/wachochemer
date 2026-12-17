# Roadmap

Stand 22. November 2026. [Produktiver Alpha-Betrieb](production.md).

## Implementiert

- M1 bis M4 mit Rezeptkatalog, Datumsschlüsseln, Portionen und Restenlogik.
- M5 Zutatenaggregation und manuelle Zusatzartikel.
- M6 Bring!-Einzelrezeptlinks sowie Kopier- und Exportvorbereitung.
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

Der automatische Bring!-Gesamtimport bleibt technisch unbestätigt. Händleraktionen sind M11 und separate Recherche. Weitere Sprachen, öffentliche Rezeptredaktion in der App und eine eigene Domain sind spätere Entscheidungen. Offline-Schreibbetrieb ist nicht vorgesehen.

## KI-Strategie und wirtschaftliche Skalierung (Entscheid 15. Dezember 2026)

Wachochemer verwendet zunächst weiterhin einen zentral betriebenen KI-Zugang. Eigene API-Schlüssel sind keine Voraussetzung für Haushalte. Wochenplan, Kochbuch, manuelle Rezepterfassung und strukturierter Linkimport ohne KI bleiben als kostenlose Basis vorgesehen. KI-Text- und Fotoimporte eignen sich später für ein begrenztes Gratis-Kontingent und ein höheres Premium-Kontingent pro Haushalt. Preise und Kontingente werden erst anhand realer Nutzung und Gesamtkosten festgelegt; CHF 2.90 pro Monat sowie 5 bzw. 100 Importe sind lediglich Diskussionswerte, keine Zusage.

### Jetzt vorbereiten

- Bestehende serverseitige Importkontrolle und Modellkonfiguration prüfen und wiederverwenden. Anbieter und Modell zentral konfigurierbar halten; noch keine zusätzlichen Anbieter integrieren.
- Maximale Seitenzahl zentral als serverseitige Konfiguration mit konsistenter Anzeige im Client führen; Standard vorerst vier Seiten pro Rezept. Sichere Dateigrössen- und Transportgrenzen erhalten.
- Tatsächliche KI-Nutzung je Haushalt und Monat erfassen: Anbieter, Modell, Importart, Seitenzahl, Anzahl Versuche, Erfolg/Fehler, verfügbare tatsächliche Eingabe-, Cache- und Ausgabetokens. Auch abrechenbare Fehlversuche berücksichtigen; keine fehlenden Verbrauchsdaten als null Kosten interpretieren.
- Kosten aus versionierten Modellpreisen und tatsächlichem Verbrauch als Schätzung ableiten, Währung und Preisstand dokumentieren, regelmässig mit Anbieterabrechnung abgleichen. Keine Rezepttexte, Fotos, API-Schlüssel oder vollständigen Anbieterantworten in Nutzungsprotokollen.
- Haushaltsbezogene Monatskontingente serverseitig durchsetzen, Parallelzugriffe, Wiederholungen, bestehende Rate-Limits und Haushaltsisolation berücksichtigen. Bestehende Alpha-Haushalte nicht durch ungeprüfte neue Produktlimits einschränken.
- Datenschutzhinweis für Text- und Fotoimport aus tatsächlichem Anbieter ableiten, vor Übermittlung verständlich anzeigen; Seitenzähler und maximale Seitenzahl verständlich getrennt darstellen.

### Später nach Auswertung realer Nutzung

- Nach mehreren Monaten Eigenbetrieb Kosten je Import, monatliche Verteilung je Haushalt, Fehlversuche und Infrastruktur-/Zahlungskosten auswerten; erst dann Freemium/Premium-Kontingente, Preise und Wirtschaftlichkeit entscheiden.
- Weitere KI-Anbieter und optional eigene API-Schlüssel pro Haushalt als Expertenfunktion evaluieren. Schlüssel ausschliesslich serverseitig geschützt speichern, niemals an Browser oder Logs ausgeben; Zugriff, Rotation und Löschung absichern. Kein stiller Rückfall auf kostenpflichtige zentrale Nutzung.
- Abonnement, Zahlungsabwicklung und Premium-Freischaltung erst nach gesondertem Entscheid implementieren. Kein neuer kostenpflichtiger Dienst ohne Freigabe.

Die technische Vorbereitung ist kein Auftrag zur sofortigen Einführung eines Bezahlmodells.
