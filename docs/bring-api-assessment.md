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
