# PostgreSQL-PoC mit Better Auth

Dieser Versuch zu [Issue #88](https://github.com/zefad3v/wachochemer/issues/88#issuecomment-7839913993) prüft die kleinste nutzbare Kombination aus Better Auth, PostgreSQL und einer Haushalts-API. Der Test verwendet drei synthetische Konten mit `example.test`-Adressen, zwei Haushalte und einen lokalen HTTP-Server. Ein Mail-Speicher im Testprozess fängt die vom Auth-System erzeugten Bestätigungslinks auf. Die Tests folgen diesen Links über HTTP.

## Reproduzieren

Im Verzeichnis `experiments/issue-88/backend/` mit Node.js ≥ 22, npm, Docker und OpenSSL ausführen.

```sh
npm ci
npm test
```

Der Test startet das im Skript per Digest fixierte PostgreSQL-Image mit zufälligem Passwort und Loopback-Port. Beim Ende stoppt er den Container und entfernt dessen flüchtige Daten. PostgreSQL meldete für diese Prüfung Version 17.12. Der Test richtet Better Auth 1.7.30 mit dessen eigenem Migrationsmodul ein. Testkonten und Mitgliedschaften werden während des Laufs erstellt. Der Prozess schreibt keine Zugriffs- oder Bestätigungslinks ins Ergebnis.

## API und Nachweis

| Methode und Pfad ab `/api/households/{haushalt}` | Verhalten |
| --- | --- |
| `GET /recipes` | Export aller privaten Rezepte des Haushalts als JSON-Liste |
| `GET /recipes/{id}` | Ein Rezept als `{id, revision, document}` |
| `PUT /recipes/{id}` | Rezept anlegen oder mit erwarteter Revision ersetzen |
| `GET /weeks/{wochenbeginn}` | Eine gespeicherte Woche als `{id, revision, document}` |
| `PUT /weeks/{wochenbeginn}` | Woche anlegen oder mit erwarteter Revision ersetzen |

Ein `PUT` übergibt `{revision, document}`. Revision 0 legt an. Ein bedingtes Update speichert nur mit der aktuellen Revision und erhöht diese um eins. Veraltete Revisionen ergeben HTTP 409. Zwei parallele Änderungen mit derselben Revision ergeben einen Erfolg und einen Konflikt. Der Test liest nach dem Konflikt den erfolgreichen Stand und prüft den JSON-Roundtrip einschliesslich Text, Menge, Einheiten und Planeinträgen.

Der PoC verwendet die vorhandene Rezept- und Zutatenvalidierung, die vorhandene Wochenberechnung mit Donnerstag als Wochenbeginn sowie die bestehenden Prüfungen für manuelle und rezeptbasierte Einträge. Die Testrezepte haben absichtlich in beiden Haushalten dieselbe ID und verschiedene Inhalte. Ein weiterer Test prüft, dass eine Woche ein ausschliesslich im anderen Haushalt vorhandenes Rezept nicht referenzieren kann.

## Sicherheitsgrenzen

Better Auth verwaltet Passwortprüfung, Mailbestätigung, signierte Sitzungscookies und TOTP. Der PoC übernimmt den serverseitigen Nachweis einer erfolgreich mit TOTP eingerichteten oder angemeldeten Sitzung in eine PostgreSQL-Tabelle, gebunden an die von Better Auth neu erstellte Sitzungs-ID. Der Hook setzt den Nachweis ausschliesslich nach erfolgreicher TOTP-Prüfung. Die TOTP-Sitzungsbelege entfallen beim Löschen der jeweiligen Sitzung per Fremdschlüssel. Alt-Sitzungen ohne TOTP-Beleg haben nach Aktivierung keinen Haushaltszugriff. Die HTTP-Oberfläche erlaubt die TOTP-Einrichtung und -Prüfung und erzwingt einen neuen Faktornachweis bei jeder erneuten Anmeldung eines Kontos mit aktivem TOTP.

Die Datenbank-Richtlinien für Rezepte und Wochen prüfen Live-Sitzung, bestätigte E-Mail, aktuellen TOTP-Status, erforderlichen Sitzungsbeleg und Haushaltsmitgliedschaft. Die API-Rolle kann Auth-Daten und Sitzungsbelege weder lesen noch pflegen. Die Auth-Rolle verwaltet die Auth-Tabellen und kann einen TOTP-Beleg einfügen. Die Migrations- und Fixture-Rolle existiert im lokalen Teststart. Die geprüfte Vertrauensgrenze liegt am API-Server: Dieser prüft das signierte Cookie und hinterlegt das ermittelte Session-Token als transaktionslokalen PostgreSQL-Parameter. Direkte Verbindungen mit der API-Rolle sind Teil des vertrauenswürdigen Serverpfads.

Die Tests decken beide Zugriffsschichten ab, darunter fremde Lese- und Schreibzugriffe, gleichberechtigte Haushaltsmitglieder, sofortigen Mitgliedschaftsentzug, eine bestätigte und eine unbestätigte Anmeldephase, fehlerhaften TOTP-Code, die Alt-Sitzung sowie das Fehlen eines serverseitigen TOTP-Belegs. Die bestehende App erhält aus diesem Versuch keine neue Laufzeitabhängigkeit.

Zum Umfang gehören synthetische Mail-Links, HTTP auf Loopback und die dokumentierten Rezept-/Wochenoperationen. SMTP-Zustellung, produktive Kontomigration, MFA-Wiederherstellung und -Deaktivierung, Einladungen, Restenreservierung, Dateiablage, Rezeptlöschung, Betriebsüberwachung, Begrenzung von Anfragegrösse und -dauer und produktiver Missbrauchsschutz bleiben Gegenstand einer allfälligen Folgeprüfung. Bei betrieblichen Logs und Traces müssen SQL-Bindparameter mit Sitzungstokens und Auth-Cookies vertraulich bleiben. Bei einer Weiterentwicklung erfordern das Upgrade des sitzungsbezogenen Auth-Hooks und seine Nebenläufigkeits- und Fehlerpfade eigene erneute Prüfung.
