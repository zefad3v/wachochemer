# Wachochemer

## Projektgrenze

Dieses Repository ist ausschliesslich `zefad3v/wachochemer`. Vor Schreiboperationen Arbeitsverzeichnis, `git remote get-url origin`, Branch und `git status --short` prüfen. Nur diesen Repository-Pfad und ausdrücklich diesem Projekt zugeordnete Dienste verwenden. Keine anderen Projekte oder Sites auflisten, öffnen, ändern oder deren Konfiguration übernehmen, um eine fehlende Zuordnung zu ersetzen.

Ein Supabase-Projekt darf erst nach eindeutig bestätigter Zuordnung zu Wachochemer verändert werden. Öffentliche Projekt-URL und Publishable Key dürfen in die Browserkonfiguration. Datenbankpasswörter, Secret Keys und `service_role` dürfen weder in Browserdateien noch in Commits gelangen.

## Verbindliche Agentenrichtlinie und Entscheidungsgrenzen

Die [allgemeine Arbeits- und Freigaberichtlinie](docs/agent-governance.md) ist ab 26.12.2026 verbindlich und vor Auftragsbeginn zu lesen. Sie gilt für Hauptagent, alle Subagenten, Implementierung, Reviews, QA und Release.

- Eigenständig technische Umsetzung, belegbare Fehlerkorrekturen innerhalb des ausdrücklich freigegebenen Solls, Tests und erlaubte Veröffentlichung erledigen. Keine neue fachliche, gestalterische oder sonstige Produktentscheidung ableiten oder ungefragt umsetzen.
- Sichtbare Änderungen müssen durch eine konkrete Freigabe oder ausdrücklich delegierten Spielraum gedeckt sein. Zusätzliche Indikatoren, Icons, Konturen, Schatten, Farben, Form-/Layoutänderungen und neue Bedienabläufe sind kein automatischer Teil einer technischen Korrektur, auch nicht aufgrund eines Review-Hinweises oder einer allgemeinen Anforderung an Kontrast/Erkennbarkeit.
- Bei notwendigen ungeklärten Design-/Produktentscheidungen konkrete Abweichung und Vorschlag vorlegen; nur betroffenen Teil zurückstellen, unabhängige freigegebene Arbeiten fortführen. Zugänglichkeit, Sicherheit und erforderliche Prüfungen nicht umgehen. Keine Änderung der Sollvorgaben zur Rechtfertigung einer Implementierung.
- Alle Agenten melden relevante Verbesserungspotenziale und begründete Einwände aktiv, auch wenn diese ausserhalb des Auftrags liegen oder die Umsetzung nicht blockieren. Der Koordinator bündelt sie priorisiert, dokumentiert Belege, Nutzen, Risiken, Alternativen und Empfehlung im zugehörigen Issue/PR und nennt sie ausdrücklich in der Rückmeldung an den Projektverantwortlichen. Keine stillschweigende Verwerfung, keine ungefragte Umsetzung. Details in der allgemeinen Agentenrichtlinie.
- Koordinator übergibt Grenzen an jeden Agenten und kontrolliert vor Merge die tatsächlichen Änderungen gegen dokumentierte Freigaben. Nicht freigegebene sichtbare Änderungen aus dem Release entfernen oder separat zur Entscheidung vorlegen. Review-Befund, technische Freigabe und persönliche Produktabnahme auseinanderhalten.

## Fachliche Vorgaben

- Mehrere Konten teilen einen Haushalt. Alle Mitglieder haben dieselben Rechte.
- Anzahl der mitessenden Personen ist unabhängig von Login-Mitgliedschaften.
- Onlinebetrieb ohne Offline-Schreibwarteschlange. Fehlgeschlagene Speicherung darf keinen Erfolg anzeigen und nicht in einen lokalen Ersatzplan ausweichen.
- E-Mail/Passwort mit bestätigter E-Mail; TOTP ist pro Konto optional. Sobald ein Faktor aktiviert ist, erzwingt die Datenbank AAL2.
- Jeder Haushaltszugriff braucht eine Mitgliedschaft. Auch RPC-Schreibvorgänge und Restenreservierungen müssen diese Prüfung serverseitig durchsetzen.
- Einzige Ausnahme für die ausdrücklich gewünschte Einladungsvorschau vor der Anmeldung: Mit einem gültigen, zufälligen Einladungs-UUID dürfen ausschliesslich die Ziel-E-Mail und der Haushaltsname angezeigt werden. Kein Auflisten oder Suchen nach E-Mail/Haushalt, keine weiteren Daten und keine Schreibrechte. Abgelaufene, zurückgezogene oder unbekannte Links geben keine Vorschau. Der Beitritt selbst braucht weiterhin die passende bestätigte Kontoadresse und gegebenenfalls AAL2; weitere Haushaltszugriffe erfordern Mitgliedschaft.
- Fremde Änderungen dürfen nicht still überschrieben werden. Versionskonflikte müssen den Entwurf erhalten und ein ausdrückliches Neuladen erlauben.
- Die Bedienoberfläche verwendet Deutsch (Schweiz). Ausschliesslich der App-Name «Wa chochemer» bleibt im Dialekt. Alle übrigen sichtbaren Beschriftungen, Hilfetexte, zugänglichen Namen und die Druckansicht verwenden Schweizer Hochdeutsch (z. B. «Wochenplan», «Mittagessen», «Abendessen», «Resten», ss statt ß). Bestehende Rezeptinhalte, technische Schlüssel, Pfade und Daten nicht allein wegen dieser Sprachregel ändern. Technische Schlüssel wie `lunch` gehören nicht in sichtbare Titel.

## Prüfung

Für Änderungen an gemeinsamem Speicher oder Auth ausführen

```sh
npm ci
npm test
npm run test:database
npm run test:online
```

Nach einer SDK-Änderung `npm run build:auth` ausführen und Bundle samt Lizenzhinweisen committen. DOM-Tests simulieren Supabase; PGlite prüft PostgreSQL mit Auth-Fixtures. Diese Prüfungen nicht als echte Supabase- oder iPhone-Abnahme ausgeben. Einrichtung und offene Dienstabnahme sind in `supabase/README.md` dokumentiert.

## Auftragsausführung und Releasefreigabe

Die auftragsspezifische Freigabe durch Fabian umfasst standardmässig die vollständige Abarbeitung bis zur Veröffentlichung. Diese Regel gilt für Codex und andere Agenten im Projekt.

- Eindeutig beauftragte Fehlerkorrekturen, Layoutkorrekturen gemäss freigegebenen UI-Standards und Funktionen mit freigegebenem Konzept eigenständig umsetzen, prüfen, per Pull Request integrieren und veröffentlichen. Nach bestandenen relevanten automatisierten Tests und eigener technischer Prüfung ist keine zusätzliche persönliche Merge- oder Releasefreigabe erforderlich. Explizite auftragsspezifische Einschränkungen haben Vorrang.
- Vor dem Merge aktuellen main, Konflikte, CI, Sicherheits- und Datenkompatibilität sowie die korrekte Release-Reihenfolge prüfen. Erforderliche kompatible Datenbankmigrationen und Dienste vor dem Frontend bereitstellen. Keine Schutzmechanismen oder erforderlichen Prüfungen umgehen. Nach Veröffentlichung Liveversion prüfen und Ergebnis in PR/Issue dokumentieren.
- Bei offenen fachlichen oder gestalterischen Produktentscheidungen, erheblichen technischen Risiken, nicht bestandenen erforderlichen Prüfungen oder nicht rückwärtskompatiblen bzw. destruktiven Änderungen nur den betroffenen Teil zurückstellen und konkret begründen. Zuerst sichere Alternativen selbstständig prüfen. Unabhängige freigegebene Teile weiterbearbeiten. Keine unnötigen Rückfragen.
- Offene echte Geräte- oder Dienstabnahmen klar ausweisen; wenn sie für einen sicheren Betrieb notwendige Voraussetzungen sind, den betreffenden Release bis zur Abnahme zurückstellen. Keine erfolgreiche externe Übernahme vortäuschen. Die produktive Bring!-Integration aus #73 bleibt bis zur Konzeptfreigabe und zum erfolgreichen Praxistest zurückgestellt.
- Issues erst als abgeschlossen markieren, wenn die jeweiligen Abnahmekriterien erfüllt sind; Merge und Liveprüfung allein ersetzen keine noch erforderliche fachliche Abnahme.

## Betrieb und Änderungen

Die App ist eine produktiv genutzte Alpha. Aktuell gelten docs/production.md, docs/architecture.md und docs/roadmap.md. Datierte UI-Berichte sind historische Nachweise.

Öffentliche Startrezepte bleiben in data/recipes, private Rezepte im gemeinsamen Haushalt. Der technische App-Pfad prototype bleibt aus Gründen der PWA- und Sitzungskompatibilität bestehen. Root-Einstieg und öffentliche Rezeptseiten werden durch scripts/build.mjs erzeugt.

Änderungen müssen bestehende Konten, Haushaltsdaten, Links und Sitzungen erhalten. Keine produktiven Daten zu Testzwecken löschen oder zurücksetzen. Kein Hostingwechsel oder neue kostenpflichtige Dienste ohne Nutzerauftrag. Bestehende Autorisierung für Umsetzung und Veröffentlichung gilt im jeweiligen Auftragsumfang.

Vor Änderungen relevante Quellen lesen. Referenzen und IDs stabil halten, bestehende Fachlogik wiederverwenden. Tests mit realer Aussagekraft ausführen. Automatisierte Tests und tatsächliche iPhone-Abnahme klar unterscheiden. Die Dokumentation im selben Paket nachführen.

Für neue oder geänderte Oberflächen gelten die [gemeinsamen UI-Regeln](docs/ui-standards.md).

## Pilot für visuelle UI-Prüfung

Bei den freigegebenen grösseren UI-Änderungen #71/#72 den [agentengestützten UI-Prüfpilot](docs/ui-review-workflow.md) ausdrücklich anwenden; #69 dokumentiert das Ergebnis. Subagenten gezielt für Implementierung, unabhängige UI-Prüfung und QA delegieren, sofern die Umgebung dies unterstützt. Höchstens drei gleichzeitig aktive Subagenten, Tiefe zwei und drei Korrekturdurchläufe pro abgegrenztem Paket. Keine unbeschränkte Rekursion oder Änderung der Sollvorgaben zur Fehlerkaschierung. Bei fehlender Delegationsfunktion den dokumentierten Ersatzablauf verwenden. Einfache Änderungen weiterhin mit einem Agenten. Bestehende Release- und Sicherheitsregeln bleiben verbindlich.

## Modellwahl und Nutzungskontingent

Fabian hat die sparsame, rollenbezogene Modellwahl am 18.12.2026 verbindlich freigegeben. ChatGPT- und Codex-Aufträge sollen das gemeinsame Nutzungskontingent schonen. Subagenten übernehmen nicht pauschal das teuerste Modell oder die höchste Reasoning-Stufe des Hauptagenten.

| Rolle / Aufgabe | Bevorzugtes Modell | Reasoning |
| --- | --- | --- |
| Hauptagent bei komplexer Architektur und Koordination | GPT 6.2 Astra (gpt-6.2-astra) | High |
| Implementierung und normale Fehlerkorrekturen | GPT 6.2 Sol (gpt-6.2-sol) | Medium |
| Unabhängige Sicherheitsprüfung, komplexe Auth-/Datenrisiken | GPT 6.2 Astra (gpt-6.2-astra) | High |
| Visuelle UI-Prüfung | GPT 6.1 Terra (gpt-6.1-terra) | Medium |
| Recherche und Quellcode-Erkundung | GPT 6.2 Sol (gpt-6.2-sol) | Low |
| Einfache Tests, Routineprüfungen und Dokumentation | GPT 6 Luna (gpt-6-luna) | Low |

- GPT 6.3 Astra nur für besonders anspruchsvolle Architektur-, Sicherheits- oder Fehlersuche-Aufgaben, wenn die sparsamere Modellwahl nicht ausreicht. Keine pauschale Max-/Ultra-Stufe. Bei sicherheitskritischen oder schwierigen Befunden gezielt eskalieren und begründen; notwendige Tests und unabhängige Reviews nicht aus Spargründen weglassen.
- Modell und Reasoning bei Delegation explizit wählen, soweit die jeweilige Umgebung und der Plan diese Auswahl unterstützen. Bei Nichtverfügbarkeit das geeignetste unterstützte sparsame Modell nutzen; wenn nur Vererbung möglich ist, den Auftrag entsprechend eingrenzen und die Einschränkung offen dokumentieren. Keine erfolgreiche Modellumstellung behaupten, wenn die Umgebung sie nicht bestätigt. Diese Tabelle ist eine Projektanweisung, keine technische Änderung der Kontingent-/Laufzeitkonfiguration.
- Einfache und voneinander abhängige Aufgaben im Hauptagenten bearbeiten. Nur für unabhängige, klar abgegrenzte Aufgaben delegieren, wenn Nutzen den zusätzlichen Tokenverbrauch rechtfertigt. Standard höchstens drei gleichzeitig aktive Subagenten, Tiefe zwei, höchstens drei Korrekturrunden pro Paket; keine unnötige Rekursion, Doppelarbeit oder Vollkontextweitergabe. Bei erreichtem Limit Fortschritt, verbleibende Arbeit und nächste Schritte in GitHub dokumentieren, statt blind neu zu starten.
- Bei umfangreichen Aufträgen im Ergebnis die tatsächlich verfügbaren/verwendeten Modelle und Reasoning-Stufen angeben, soweit überprüfbar. Abweichungen und unbekannte Laufzeitwerte kenntlich machen. Bestehende Sicherheits-, Qualitäts- und Releasevorgaben gelten unverändert.
