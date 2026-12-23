# Bring! Anbindung: geprüfte Schnittstellen und Produktentscheid

Stand 18.12.2026. Den produktiven Funktionsumfang beschreibt der [Alpha-Betrieb](production.md).

## Verifizierte offizielle Integration

* Bring! [Web-to-App Import Developer Guide](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration), Revision 1.3, beschreibt ein Rezept pro Widget oder Deeplink.
* Eingabe kann eine öffentliche URL mit Schema.org/JSON-LD Rezeptdaten oder eine unterstützte JSON-Datei sein. Der Parser benötigt u. a. Titel, Autor und Zutaten.
* Ein Import lässt sich über das offizielle Widget `data-bring-import` oder über den Deeplink `https://api.getbring.com/rest/bringrecipes/deeplink?url=...&source=web&baseQuantity=...&requestedQuantity=...` auslösen. Der Parser unterstützt Portionsskalierung.
* Der Bring! [Blog zum Wochenplan](https://www.getbring.com/blog-posts/essen-planen-fur-die-woche-mit-bring) beschreibt einen Importvorgang für jedes Rezept: Zutaten auswählen und gesammelt für dieses Rezept in die Bring!-Liste übernehmen. Das Rezept wird beim Import in «Meine Rezepte» gespeichert.
* **Nicht dokumentiert**: Offizieller Batchimport mehrerer Rezept-URLs, Abfrage, ob eine Rezept-URL bereits in «Meine Rezepte» vorhanden ist, oder direktes Hinzufügen beliebiger Einkaufsposten über eine öffentliche authentifizierte API.
* Folglich lassen sich die zwei Zustände «Rezept bereits gespeichert» und «Zutaten für den aktuellen Einkauf noch nicht hinzugefügt» über die offizielle Web-to-App Schnittstelle nicht sicher unterscheiden. Ein UI-Häkchen darf nur bedeuten, dass ein lokaler Vorgang bestätigt wurde, nicht dass ein Rezept in Bring! vorhanden ist.

## Inoffizielle API

* [miaucl/bring-api](https://miaucl.github.io/bring-api/) dokumentiert `batch_update_list` mit mehreren Posten in einem Vorgang, sowie Listenlesen und Einträge ändern.
* Diese Python-Bibliothek ist ausdrücklich **nicht von Bring! autorisiert oder unterstützt**. Für Login sind Benutzerzugangsdaten nötig, und die interne Schnittstelle kann sich ändern. Das ist keine öffentliche Integrationszusage und kein Grund, Credentials in das statische Frontend aufzunehmen.
* Ein möglicher künftiger Pilot benötigt eine bewusste Entscheidung zu Nutzungsbedingungen, geschütztem Backend, Auth, Token-Management, Dubletten, Grösseneinheiten, Zugriffsrechten und Backup. Ohne diesen Entscheid keine Implementierung.

## Freigegebener Wochenablauf

«Einkauf» startet mit der angezeigten Planwoche. Ein anderer Zeitraum lässt sich bei Bedarf einstellen. Die Vorschau skaliert nach Kochportionen und aggregiert alle geplanten Kochvorgänge. Resten erzeugen keine weiteren Zutaten. Zugeordnete Zutaten werden nach ihrer kanonischen ID gruppiert. Kilogramm und Gramm, Liter und Milliliter werden zusammengeführt. Andere Einheiten sowie Pflicht- und optionale Mengen bleiben getrennt. Mengenbereiche, unbemessene Zutaten, Zusatzartikel und Warnungen bleiben sichtbar. Ein manuelles Menü ohne Rezept liefert keine berechenbaren Zutaten. Kombinierte Mahlzeiten als eigener Eintragstyp sind Gegenstand von [#53](https://github.com/zefad3v/wachochemer/pull/53).

Für den primären Wochenablauf werden die Mengen als ein generisches HTML-Rezept «Wachochemer Einkaufsliste» mit JSON-LD und einer Basis- und Zielportion vorbereitet. Die Nutzeraktion weist auf die Weitergabe der Zutaten hin. Bring! öffnet die Artikelauswahl und übernimmt die bestätigten Artikel. In [#81](https://github.com/zefad3v/wachochemer/issues/81) blieben 250 g Reis, 0.75 Stück Limette, 0.5 Stück Limette (optional) und 0.375 Bund Koriander (optional) in Vorschau und Testliste erhalten. Die Limetten erschienen getrennt. Für diesen Test wurde [eine statische synthetische HTML-Fixture](https://zefad3v.github.io/wachochemer/tests/fixtures/bring/synthetic-recipe.html) verwendet.

Der geführte Einzeltransfer bleibt über die öffentlichen Archivrezepte verfügbar, auch direkt aus dem Rezeptdetail. Öffnen und eigene Bestätigung sind zwei Schritte. Bestätigungen gelten in der geöffneten Ansicht für den aktuellen Haushalt, Zeitraum und unveränderten Kochvorgang. Eigene Rezepte benötigen den sicheren temporären Export, damit die gespeicherten Mengen und optionalen Zutaten stimmen. Zusatzartikel lassen sich bei der Einzelübergabe direkt in Bring! ergänzen. Eine eigene gemeinsame Einkaufsliste ist in [#80](https://github.com/zefad3v/wachochemer/issues/80) erfasst.

## Aktivierung des Sammeltransfers

Für die produktive Freischaltung braucht der öffentlich erreichbare Abruf HTTPS, HTML, einen kryptografisch zufälligen signierten Token, maximal 60 Minuten Gültigkeit, automatische physische Löschung und den Nachweis, dass vollständige Tokens in keiner Zugriffs- oder Anwendungsprotokollierung landen. Die serverseitige Erzeugung verlangt ein bestätigtes Konto sowie Haushaltsmitgliedschaft und bei aktiviertem Faktor AAL2. Öffentliche Daten beschränken sich auf Zutaten und generische Rezeptmetadaten. Ein gültiger Link kann während der Laufzeit mehrfach abgerufen werden. `no-store` und `noindex` sind Anweisungen an Abrufende und geben keine Zusage über Speicherung bei Bring!.

Die bestehende Supabase-Standarddomain schreibt `text/html` für GET auf `text/plain` um. Für Wachochemer ist derzeit kein geeigneter bereits zugeordneter HTML-Endpunkt mit redigierter URL-Protokollierung bestätigt. Der Sammeltransfer bleibt deshalb in der Produktion deaktiviert. Für die Abnahme auf dem iPhone fehlen die Wiederholung eines integrierten Exports, Abbruch, Einzeltransfer, Rezeptablage unter «Meine Rezepte» und der abgelaufene Rücklink. Der Entscheid ersetzt die frühere Fallback-Priorisierung aus [Konzept-PR #76](https://github.com/zefad3v/wachochemer/pull/76). [Supabase-Entwicklungshinweise](https://supabase.com/docs/guides/functions/development-tips) · [Freigabe in #73](https://github.com/zefad3v/wachochemer/issues/73#issuecomment-7803928961)

## Produktregel

**Ein in Bring! gespeichertes Rezept ist nicht dasselbe wie die für einen Einkauf benötigten Zutaten.** Wachochemer darf Zutaten nur nach nachvollziehbarer Nutzerentscheidung als übertragen markieren. Es muss nichts automatisch noch einmal senden und niemals den Bring!-Status behaupten, den es nicht abfragen kann.

## Konzept zur Abnahme für #73

Stand 16.12.2026, geprüft gegen `main` bei `44838ff`. Der bestehende Einkauf verwendet `buildTransferManifest` für die Vorschau und erzeugt einen Link pro Kochvorgang. Öffentliche Archivrezepte verwenden die generierten Rezeptseiten. Haushaltsrezepte verwenden die öffentliche Originalquelle, sofern eine HTTPS-Adresse hinterlegt ist. Bring! liest dabei den Inhalt dieser Seite. Haushaltsänderungen an Zutaten, Einheiten und optionalen Zutaten sind darin nicht enthalten. Eine gültige HTTPS-Adresse allein beweist weder die öffentliche Erreichbarkeit noch die Übereinstimmung mit dem Haushalt.

### Offizieller Weg und Sammelrezept

| Ansatz | Befund | Entscheid zur Abnahme |
| --- | --- | --- |
| Mehrere Rezepte oder Zutaten in einem Aufruf | Der im Projekt ausgewertete Guide Revision 1.3 beschreibt eine einzelne Quelle je Deeplink. Der dokumentierte Wochenablauf wiederholt den Rezeptimport. Ein offizieller Batch-Endpunkt und eine öffentliche Partnerspezifikation sind nicht belegt. | Serienimport erst bei dokumentierter Schnittstelle und Test mit einer separaten Bring!-Liste. |
| Ein synthetisches Sammelrezept | Die aggregierten Wochenzutaten lassen sich als ein Schema.org-Rezept mit Basis- und Zielmenge 1 darstellen. Der dokumentierte Link kann eine einzelne URL dafür enthalten. Bring! müsste diese URL serverseitig abrufen können. Das tatsächliche Parsing, Dezimalmengen, Markierungen und Übernahme in die Liste sind offen. | Kein öffentliches Sammelrezept mit Haushaltsdaten. Ein zeitlich begrenzter URL-Token wäre für Dritte mit dem Link nutzbar und verhindert keine Speicherung bei Bring!. Ein öffentlich erreichbarer Versuch kommt nur mit vollständig synthetischen Daten auf einer freigegebenen Testadresse infrage. |
| Autorisierte Partnerschnittstelle | Ein dokumentierter Vertrag zur Authentisierung, Datenschutzzwecken, Listenberechtigung, Batch-Verarbeitung und Rückmeldung liegt nicht vor. | Bring! um offizielle Optionen bitten. Inoffizielle Login-Schnittstellen bleiben ausserhalb des Konzepts. |

Für die Recherche wurden der im Projekt dokumentierte [offizielle Entwickler-Guide](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration) und der dort verlinkte [Wochenplan-Artikel von Bring!](https://www.getbring.com/blog-posts/essen-planen-fur-die-woche-mit-bring) herangezogen. Der erneute Direktabruf des Guides aus der Cloud wurde mit HTTP 403 blockiert. Die automatische Netzprüfung hat die beantragte Erweiterung der ausgehenden Zugriffe abgelehnt. Damit fehlen eine aktuelle unabhängige Bestätigung des Vertrags und eine echte Testübernahme. Community-Bibliotheken belegen keinen offiziellen Weg.

### Einkauf aus dem Wucheplan

1. «Einkauf» öffnet die dargestellte Woche. Abweichende Zeiträume bleiben als optionale Einstellung erreichbar. Die Seite zeigt die geplanten Kochvorgänge und eine kompakte Zutatenübersicht. Restenmahlzeiten verbrauchen bestehende Portionen. Manuelle Menütexte oder fehlende Rezepte zeigen einen Hinweis, wenn die Zutatenbasis fehlt.
2. Die Kochmenge ist massgeblich. Pro Zutat beide Enden eines Mengenbereichs mit Kochportionen / Grundportionen skalieren. Kanonische Zutaten-ID und gleiche Einheit zusammenführen. Für variierende Einheiten erst nach Abnahme gezielt kompatible Paare umrechnen (g/kg und ml/l). Stück, Bund oder Dose bleiben ohne gesicherte Umrechnung getrennt. Fehlende Mengen und «nach Geschmack» bleiben sichtbar. Die Rechnung behält ihre Genauigkeit bis zur Darstellung.
3. Optionale Zutaten gehen bei jedem unterstützten Transfer mit. Bei derselben Zutat und Einheit Pflicht- und optionale Teilmengen getrennt ausweisen, sonst geht die Kennzeichnung beim Zusammenführen verloren. Mengenwarnungen aus [Paket #70](https://github.com/zefad3v/wachochemer/issues/70) vor dem Transfer sichtbar machen. Keine zweite manuelle Einkaufsliste. Eine Vorschau hilft bei Mengenfehlern und nicht übertragbaren Kochvorgängen. Eine Abwahl optionaler Zutaten kann der Nutzer in Bring! treffen, sofern der offizielle Import sie anbietet.
4. Bei einem Wochenimport stecken die aggregierten Mengen im Payload. Beim Einzeltransfer sieht der Nutzer die aggregierte Übersicht, Bring! erhält jedoch Mengen je Rezept. Wie Bring! gleiche Zutaten oder zwei Zeilen mit verschiedenen optionalen Markierungen zusammenführt, muss auf einer echten Liste geprüft werden. Wachochemer zeigt keine in Bring! angeblich summierte Menge an.

### Geführter Einzeltransfer als Rückfalllösung

- Eine vorübergehende Checkliste in der geöffneten Ansicht zeigt die Kochvorgänge in Wochenreihenfolge. Ein zusammengefasster Transferschritt kann Wiederholungen desselben unveränderten Rezepts mit derselben Quelle bündeln, sofern Bring! die Summe der Kochportionen korrekt anwendet. Mengen und betroffene Tage bleiben im Schritt sichtbar.
- «In Bring! öffnen» öffnet auf Nutzeraktion genau einen offiziellen Link. Der lokale Zustand wechselt zu «Geöffnet». Nach Rückkehr bleibt die Position erhalten. «Übernahme bestätigen» markiert den Schritt als «Von dir bestätigt» und hebt den nächsten offenen Eintrag hervor. Erneut öffnen und Bestätigung zurücknehmen bleiben möglich. Fokuswechsel, Linköffnung oder App-Rückkehr sind keine Bestätigung. Es gibt keine automatische Übergabe im Hintergrund.
- Die Checkliste ist an Haushalt, Woche und Version der betrachteten Kochvorgänge gebunden. Änderungen an Rezept oder Kochmenge setzen nur betroffene Bestätigungen zurück. Beim Haushaltswechsel oder Abschluss wird die temporäre Sitzung verworfen. Keine Bearbeitung einer externen Bring!-Liste aus Wachochemer.
- Rezepte mit fehlender Quelle, geänderten Zutaten oder ungesicherter Optional-Kennzeichnung erscheinen mit einem konkreten Hinweis. Die direkte Übernahme wird nur für Quellen angeboten, die die ausgewiesenen Zutaten inklusive Kennzeichnung liefern. Bei fehlender Unterstützung bleiben private Zutaten in der Vorschau und können direkt in Bring! ergänzt werden. Keine öffentliche Kopie privater Rezepte als Ausweichweg.

### Layoutskizzen zur Abnahme

Inhaltskanten, Aktionsgrösse und Fokus folgen den [UI-Standards](ui-standards.md) aus #69. Portrait zeigt übereinander, Landscape und Desktop dürfen bei genügend Platz dieselben Abschnitte nebeneinander zeigen. Für Status und Aktionen bleibt Platz für lange Titel und vergrösserte Schrift.

```text
iPhone Portrait · 390 px
┌ Einkauf · 14.–20. Dez. ─────────┐
│ Zutatenübersicht                │
│ Reis                      250 g │
│ Limette              0.75 Stück │
│ Optional                        │
│ Limette               0.5 Stück │
│ Koriander            0.375 Bund │
├ Übertragung ────────────────────┤
│ Mo · Reissalat · 3 Portionen    │
│ Geöffnet                        │
│      [Übernahme bestätigen]     │
│ Mi · Reissuppe · 2 Portionen    │
│ Offen                           │
└─────────────────────────────────┘

Landscape und Desktop ab genügend Platz
┌ Einkauf · 14.–20. Dez. ──────────────────────────────────┐
│ Zutatenübersicht          │ Übertragung                  │
│ Reis                250 g │ Mo · Reissalat · geöffnet    │
│ Limette        0.75 Stück │ [Übernahme bestätigen]       │
│ Optional                  │ Mi · Reissuppe · offen       │
│ Limette         0.5 Stück │                             │
│ Koriander      0.375 Bund │                             │
└──────────────────────────────────────────────────────────┘
```

### Prüfstand und Empfehlung

- Lokal bestanden alle sieben Prüfungen in `node tests/bring.test.mjs`. Abgedeckt sind Linkparameter, getrennte Mengen und Einheiten, Resten, fehlende URL, optionale Zutaten und unbekannte Bring!-Zustände.
- Synthetischer Einzelversuch mit Reissalat (3 aus 4 Portionen) und Reissuppe (2 aus 2), dazu eine Restenmahlzeit. Lokal entstehen 250 g Reis, 0.75 Stück Pflicht-Limette, 0.5 Stück optionale Limette und 0.375 Bund optionaler Koriander. Das bestehende Manifest kombiniert die Limette zu 1.25 Stück. Ein Test-JSON-LD mit vier getrennten Zutatenzeilen, Titel, Autor, Zubereitung und einer Portion wurde vom eigenen Rezeptparser vollständig gelesen. Der lokal erzeugte Deeplink enthält eine einzige synthetische HTTPS-URL und `baseQuantity=1&requestedQuantity=1`. Die URL unter `example.org` ist ein Platzhalter. Der Versuch prüfte Format, Skalierung und URL-Aufbau, ohne eine externe Übernahme auszulösen.
- Der echte Abnahmetest braucht eine freigegebene öffentliche HTTPS-Testseite mit den synthetischen Daten und eine Bring!-Testliste auf einem iPhone. Zuerst Sammelrezept einmal öffnen und alle vier Mengen und die optionale Kennzeichnung in der Vorschau und auf der Liste prüfen. Danach zwei Einzelrezepte importieren und App-Rückkehr, Abbruch, Wiederholung und gleiche Zutaten prüfen. «Meine Rezepte» und Einkaufslisteneinträge getrennt protokollieren. Zusätzlich die Darstellung bei 390, 844 und 1280 px gemäss #69 abnehmen.
- Empfehlung zur Konzeptabnahme ist ein geführter Einzeltransfer für nachweislich geeignete Quellen. Die Wochenübersicht deckt auch private Zutaten ab. Die Umsetzung folgt erst nach Freigabe der Bedienung und geklärter Übertragung optionaler Zutaten. Ein einziger Transfer für alle privaten Zutaten setzt eine autorisierte Schnittstelle oder einen von Bring! bestätigten privaten Importweg voraus.

### Fragen für eine Anfrage an Bring!

- Gibt es einen dokumentierten Weg, mehrere Rezepte oder Zutaten in einer Aktion an eine ausgewählte Einkaufsliste zu übergeben? Welche Partnerbedingungen gelten?
- Kann ein authentifizierter oder direkt übergebener Payload ein öffentlich abrufbares Rezept ersetzen? Welche Daten speichert Bring! aus einem Import und für wie lange?
- Wie verarbeitet Bring! Dezimalmengen, Bereiche, gleiche Zutaten mit verschiedenen Einheiten und optionale Teilmengen? Welche Kennzeichnung bleibt bis zur Liste erhalten?
- Gibt es eine autorisierte Rückmeldung für Erfolg, Abbruch oder Teilübernahme sowie einen Mechanismus gegen Duplikate beim Wiederholen? Gibt es eine Sandbox oder Testliste für Partner?
