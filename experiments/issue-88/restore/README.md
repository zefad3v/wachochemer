# Synthetischer Restore für den Self-hosted-Vergleich

Der Versuch startet zwei lokale PostgreSQL-17.12-Instanzen und je einen echten GoTrue-Dienst v2.199.0. GoTrue migriert sein Auth-Schema selbst. Wachochemer verwendet die produktiven SQL-Migrationsdateien aus dem eingefrorenen Prüfstand. Die Rollen und die SQL-Claim-Helfer bilden den für Wachochemer benötigten Teil der Supabase-Datenbankumgebung ab. Der Test prüft PostgreSQL- und Auth-Verhalten. Die vollständige Supabase-Distribution, PostgREST/Kong, Edge Functions, SMTP, Storage, Cron und Plattformbackups gehören nicht zu diesem Prüfstand. Das offizielle PostgreSQL-Image `supabase/postgres:17.6.1.136` liess sich wegen fehlendem Platz beim Entpacken im Docker-Daemon nicht laden. Die Probe verwendet daher das gewöhnliche PostgreSQL-Image und denselben GoTrue-Container wie in der geprüften Compose-Vorlage. [Supabase Compose](https://github.com/supabase/supabase/blob/3acbdadf9dfd724f8da98883ffa9412467803d10/docker/docker-compose.yml) · [Offizieller Plattform-Restore](https://supabase.com/docs/guides/self-hosting/restore-from-platform)

## Reproduzieren

Im Repository-Root mit Node.js ≥ 22 und lokaler Docker-Engine ausführen.

```sh
node experiments/issue-88/restore/restore.mjs
```

Der Lauf erzeugt zufällig benannte Container und ein lokales Docker-Netz. Er veröffentlicht die Auth-Dienste auf automatisch gewählten Loopback-Ports. Datenbankzugriff erfolgt mit `docker exec` in den eigens gestarteten Containern. Es werden nur `example.test`-Konten verwendet, mit Autoconfirm für diesen Versuch. Keine SMTP-Nachrichten werden verschickt. Der Dump bleibt im Speicher, die flüchtigen Container samt Daten und das Testnetz werden nach dem Lauf entfernt.

Quelle und Ziel bekommen getrennte JWT-Schlüssel. Die Verschlüsselungskonfiguration der beiden Testinstanzen verwendet denselben kontrolliert bereitgestellten Schlüssel. Das Zielschema `auth` entsteht durch GoTrue. `pg_dump` sichert die Anwendungsschemas `public` und `wachochemer_private` sowie Anwendungs- und Auth-Daten. Die Auth-Migrationstabelle bleibt beim Ziel. Das leere `public`-Schema des neuen Ziels wird mit den wiederhergestellten Definitionen aufgebaut. Anwendung und SQL-Regeln werden auf dem Ziel geprüft. In einer vorhandenen SQL-Fixture nennt der Runner die Spalten für die synthetischen MFA-Einträge explizit, weil das echte GoTrue-Schema gegenüber der PGlite-Fixture weitere Spalten hat.

## Aussage für eine Migration

Zwei Durchläufe mit Node.js 24.22.1 erzeugten 94’694 beziehungsweise 94’716 Byte Dump in 280 beziehungsweise 407 ms. Das Einspielen dauerte 346 beziehungsweise 434 ms. Alle sieben bestehenden SQL-Fixtures bestanden auf dem wiederhergestellten PostgreSQL. Die kontrollierten HTTP- und SQL-Prüfungen bestanden ebenfalls.

- Ein Wechsel des JWT-Schlüssels macht Quell-Access-Tokens an der Ziel-Auth-Instanz ungültig. In der Probe kann ein restauriertes Refresh-Token eine neue AAL2-Sitzung auf dem Ziel beziehen. Das beweist den lokalen Auth-Ablauf mit kontrollierten Schlüsseln. Die Browser- und PWA-Sitzungskompatibilität beim Wechsel von Projektadresse, SDK-Speicherschlüssel, Domain oder Signing-Setup bleibt ein eigenes Abnahmekriterium.
- Konto-ID, bestätigte Adresse, Passwort-Login und erneute TOTP-Prüfung sind unter den Bedingungen der lokalen Instanzen übertragbar. Ein AAL1-Login eines Kontos mit aktivem Faktor erhält weiterhin keine Haushaltsdaten. Die Verfügbarkeit und Kompatibilität der Managed-Schlüssel und -Faktordaten ist vor einem echten Cutover zu bestätigen.
- Haushaltstrennung, Rezept- und Planrevisionen sowie Einladungsvorschau lassen sich nach dem Restore prüfen. Eine Änderung auf dem Ziel wirkt sich nicht auf die Quelle aus. Für eine Rücknahme nach Zielschreibzugriffen braucht es deshalb einen geprüften Rücktransport oder eine fachlich freigegebene Wiederherstellung zu einem definierten Datenstand.
- Die Laufzeiten eines Dumps mit zwei Konten und zwei Haushalten messen nur den SQL-Pfad im lokalen Test. Sie erlauben keine Prognose für die tatsächliche RPO/RTO, Account-Zustellung oder Verfügbarkeit des Gesamtbetriebs.
