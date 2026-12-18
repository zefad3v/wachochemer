# Produktiver Alpha-Betrieb

Stand 22. November 2026. Wa chochemer wird mit echten Haushaltsdaten von Fabian und Jasmine verwendet. Der Status ist produktive Alpha mit laufender Geräteabnahme.

## Adresse und Kompatibilität

Der öffentliche Einstieg ist https://zefad3v.github.io/wachochemer/. Er leitet zur bestehenden App unter `/wachochemer/prototype/` weiter und übernimmt Queryparameter und URL-Fragment. Einladungen und Auth-Rücksprünge bleiben dadurch erhalten. Beide Einstiegsseiten unterdrücken den HTTP-Referer bei nachfolgenden Browseranfragen. Der erste Aufruf eines Einladungslinks enthält die Einladungs-ID weiterhin in der Zieladresse. Öffentliche Rezeptseiten unter `/rezepte/<slug>/` bleiben erreichbar.

Der technische App-Pfad, Manifest-ID, Manifest-Scope und die SDK-Speicherschlüssel werden beibehalten. Bestehende PWA-Installationen müssen wegen dieses Releases nicht neu erstellt werden. Der Einstieg ist kein Hostingwechsel und braucht keine neue Datenbank oder kostenpflichtige Umgebung. Der Generator erzeugt den Einstieg bei jedem Lauf erneut.

Eine spätere eigene Domain oder Verschiebung der App-Dateien braucht eine gesonderte Migration von Auth-Rücksprungadressen, Mail-Links, Manifest und Origin-gebundenen Sitzungen. Dafür ist eine eigene Releaseentscheidung erforderlich.

## Dienste und Daten

GitHub Pages hostet das Frontend. Das zugeordnete Supabase-Projekt ist `wachochemer`, Ref `gikbeszvxvqqobdqujzz`, Region `eu-central-2`. Supabase übernimmt Auth, Haushalt, Menüplan und private Rezepte. Edge Functions übernehmen Einladungsversand und Rezeptimport.

Alle Mitglieder eines Haushalts haben dieselben Rechte. Die Datenbank erzwingt Mitgliedschaft und bei aktiviertem MFA AAL2. Änderungen verwenden Revisionen. Konflikte erhalten den Entwurf. Kein Offline-Schreibbetrieb.

Öffentliche Startrezepte werden über Git gepflegt. Haushaltsrezepte werden in der App erfasst. Ein endgültiges Löschen erfordert eine Bestätigung und wird bei Verwendung im Wochenplan blockiert. Produktive Daten werden für Tests nicht gelöscht oder zurückgesetzt.

## Bedienung dieses Releases

- Wochenplan und Kochbuch haben je eine eigene Symbolschaltfläche. Auf mobilen Fenstern schweben die beiden Schaltflächen über dem Inhalt, auf Desktop stehen sie im Header. Einstellungen sind über das Zahnrad erreichbar. Die Einkaufsaktion befindet sich beim Wochenplan.
- Der Wochenplan verwendet ein durchgehendes, abgedunkeltes Rezeptbild als Atmosphäre. Der Header hat zusätzliche Tönung für lesbaren Text.
- Suche und Plus im Kochbuch werden beim Hochscrollen wieder sichtbar. Während der Eingabe bleibt die Suche zugänglich.
- Dauer und Sortierung haben angepasste geschlossene Felder und native Auswahlmenüs.
- Datum und Mahlzeit stehen bei ausreichender Breite nebeneinander. Sehr schmale Ansichten wechseln auf eine Spalte.
- Im Menüeditor werden zunächst acht Rezepte gerendert. Weitere erscheinen über eine Schaltfläche. Die Suche arbeitet über alle geladenen Rezepte.
- Kochbuchfilter und Sortierung berücksichtigen öffentliche und private Rezepte gemeinsam.

## Freigabe und Rücknahme

Änderungen laufen über einen Pull Request mit passenden automatisierten Prüfungen. Die auftragsspezifische Freigabe und die Voraussetzungen für eigenständigen Merge und Veröffentlichung gelten gemäss [AGENTS.md](../AGENTS.md#auftragsausführung-und-releasefreigabe). Nach bestandenem Review und Merge baut GitHub Pages die Veröffentlichung. Der Abschluss wird erst gemeldet, wenn die neue Version unter der Liveadresse geprüft wurde. Bei einem Fehler wird der fehlerhafte Commit über einen neuen Commit zurückgenommen. Bestehende Datenbankmigrationen werden auf Kompatibilität geprüft, bevor ein älteres Frontend wieder aktiviert wird.

Die Supabase-Backup-Verfügbarkeit und eine Wiederherstellung mit den tatsächlich gebuchten Projektleistungen sind vor einer breiten öffentlichen Freigabe gesondert zu prüfen. Ein Backup- oder Restore-Test wird durch dieses Release nicht behauptet.

## Abnahmegrenzen

Automatisierte Node-, SQL- und DOM-Prüfungen sowie eine Chromium-Prüfung in CI werden im Releasebericht ausgewiesen. Native iOS-Menüs, Statusbereich, PWA-Rotation, Touchverhalten und der Glas-Eindruck brauchen die Abnahme auf dem echten iPhone. Der Alpha-Status behauptet keine abgeschlossene allgemeine Gerätefreigabe.

Die Einkaufsvorschau zeigt die Mengen für den gewählten Zeitraum mit einem eigenen Abschnitt für optionale Zutaten. Öffentliche Archivrezepte lassen sich einzeln an Bring! übergeben. Im geführten Ablauf kann die Nutzerin oder der Nutzer jeden Schritt nach der Rückkehr selbst bestätigen. Der Sammeltransfer und die Übergabe eigener Haushaltsrezepte bleiben bis zur sicheren Dienstfreigabe deaktiviert. [Bring!-Konzept](bring-api-assessment.md)

## Dokumentation

README, Architektur und Roadmaps beschreiben den aktuellen Stand. Historische UI-Berichte behalten ihre damaligen Messwerte und Screenshots. Ein Hinweis am Anfang verweist auf diesen Betriebsstand. Ihre damaligen Aussagen zu lokalem Speicher, offenen Merges und Demo-Daten sind keine aktuellen Betriebsvorgaben.

## Anbieterunabhängiger Rezeptimport, 22. November 2026

Öffentliche HTTPS-Seiten werden ohne Anbieterliste eingelesen. Jeder Redirect wird erneut geprüft. DNS-Adressen werden auf öffentliche Ziele beschränkt und für die TLS-Verbindung festgehalten. Interne Adressen, Zugangsdaten in URLs und andere Ports sind gesperrt. Fehlende Rezeptdaten, nicht erreichbare Seiten und Grössenlimits ergeben eine Rückmeldung. Bei KI-Text plus Link wird das Rezeptbild zusätzlich versucht; ein Bildfehler verhindert den Textimport nicht. Kochkarussell wurde mit vier Portionen, zwölf Zutaten, drei Schritten, 10/20/30 Minuten und Bild geprüft.

## Transportkorrektur für die Edge-Laufzeit

Der HTTPS-Import verbindet sich mit der geprüften öffentlichen IP über Deno.connect und startet TLS mit dem ursprünglichen Hostnamen. Zertifikatsprüfung und SNI bleiben aktiv. Der Supabase-Edge-Runtime fehlen die Node-HTTPS-Option lookup und die neuere TCP-Proxy-Option von Deno.createHttpClient. Deshalb genügt ein Test mit aktuellem Deno allein nicht. Der Curry-Abruf samt zwölf Zutaten, drei Schritten, Zeit und Bild wurde am 22. November direkt in der bereitgestellten Supabase-Funktion verifiziert. Temporäre Diagnoserouten sind anschliessend entfernt worden.

## Mengenerkennung beim Curry-Import

Stückmengen erkennen auch Knoblauchzehen, Limetten, Grössenangaben mit ss oder ß und nachgestellte Hinweise wie «gepresst». Mengenbereiche mit qualifizierten Löffelangaben wie «1 bis 3 grosse EL» bleiben skalierbar; der Löffelhinweis wird beim Zutatennamen bewahrt. Unbekannte Masseinheiten bleiben zur Kontrolle offen. Bereits gespeicherte Rezepte werden nicht automatisch verändert.

Unbemessene, eindeutige Gewürzlisten wie «Salz (Pfeffer und Chili)» werden beim Import in einzelne Zutaten ohne erfundene Mengen aufgeteilt. Mengenangaben, Alternativen und beschreibende Klammerhinweise werden nicht automatisch verteilt. Bereits gespeicherte Rezepte behalten ihren Stand.

## Rezepteditor: Feldhöhen und Abstände

Einzeilige Eingaben und Auswahlen haben einheitlich 46 Pixel Höhe. Die Zahlenfelder richten sich trotz umgebrochener Beschriftungen am unteren Rand aus. Zutatenblöcke und die Aktion zum Hinzufügen verwenden explizite Abstände. Mehrzeilige Textfelder und umbrechende Schaltflächen behalten ihre benötigte Höhe.

## Rezeptimport: Swissmilk und Fehlermeldungen

Die Importmeldung steht direkt unter dem Importbereich. Fehler sind orange hervorgehoben und Link sowie eingefügter Text bleiben bei einem Fehler erhalten. Beim KI-Import mit einem Link verwendet der Server zuerst vollständige strukturierte Rezeptdaten. OpenAI verarbeitet eingefügten Text oder den Seiteninhalt, falls strukturierte Daten fehlen. Die Transportprüfung enthält das Swissmilk-Rezept «Nudeln mit Krautstiel-Rahmsauce».

## Rezeptvorschau, Rezeptbilder und Bring!

Nach dem Linkimport öffnet sich die Vorschau. Fehlende Angaben können über «Bearbeiten» ergänzt werden. Kopierte Fotos und ausgewählte Bilddateien werden als begrenztes JPEG zusammen mit dem Haushaltsrezept gespeichert. Die Rezeptrevision umfasst das Foto. Beim Update zuerst die additive Migration für Rezeptfotos in Supabase anwenden.

Mitgelieferte Rezepte werden im Repository gepflegt und als öffentliche Rezeptseiten erzeugt. Eigene Rezepte erfassen und bearbeiten die angemeldeten Haushaltsmitglieder gemeinsam. Der Einzelimport verwendet die öffentliche Archivseite mit den Zutaten und Basisportionen des mitgelieferten Rezepts. Im Wochenplan beginnt die Einkaufsvorschau bei der angezeigten Woche. Die Auswahl und Übernahme in die Einkaufsliste erfolgen in Bring!.

## Originalrezept, Bildzwischenablage und Chefkoch Mengen

Die Vorschau und das gespeicherte Rezept verlinken die gespeicherte HTTPS Quelle. Der Rezeptdialog öffnet mit Fokus auf dem Dialog. Das Einfügefeld für kopierte Bilder akzeptiert Bilddateien sowie Bilddarstellungen aus formatierten Zwischenablagen. Eine kopierte Bildadresse bleibt ein Bildlink. Chefkoch Schreibweisen wie «Zwiebel(n)», «kl. Dose/n», «n. B.» und «evtl.» werden beim Import normalisiert. Die Einheit Dose setzt die additive Migration für Rezeptmengen voraus.

## Mengen im Swissmilk Rezept für Quarkspätzli

Bei älteren Kopien können Mengenangaben zusätzlich im Zutatennamen stehen. Die App erkennt die betroffenen Einträge für Salz, Muskatnuss und Salzwasser anhand von Quelle und gespeichertem Format. Die bereinigten Angaben gelten für die Anzeige, den Editor und die Einkaufsberechnung. Sie werden beim regulären Speichern des Rezepts übernommen.

## Wochenplan drucken und Rezepte wählen

«Wochenansicht» und «Nächste Woche planen» stehen in der Tagesansicht direkt unter der Rezeptkarte. «Drucken» öffnet die Druckvorschau für den sichtbaren Zeitraum. Das A4-Blatt zeigt Mittagessen und Abendessen für alle sieben Tage und lässt freie Mahlzeiten zum Ergänzen leer. «Einkauf» öffnet in beiden Ansichten die Bring!-Vorbereitung für denselben Zeitraum. Die Rezeptwahl zeigt eine kompakte Auswahl und öffnet die Suche über «Wechseln». Das Verhalten und die responsive Gestaltung sind in [Gemeinsame UI-Regeln](ui-standards.md) beschrieben.

Das Drucksymbol im Rezeptdetail druckt Zutaten und Zubereitung für die momentan gewählte Portionszahl. Haushaltsrezepte lassen sich nach Bestätigung im Drei-Punkte-Menü löschen. Verplante Rezepte sind geschützt. Im Menüeditor sind die erweiterte Portionsplanung und die rezeptbezogene Kinderportion über das Zahnrad erreichbar.

## Strukturierte Rezeptnährwerte veröffentlichen

PR #64 und dessen Edge Function sind Voraussetzung für die produktive Abnahme des Fotoimports. Das Nährwertpaket verwendet dieselben Haushaltsrezepte und Importkontingente. Das [Supabase-Handbuch](../supabase/README.md#veröffentlichung-für-issue-66) beschreibt die Reihenfolge für Migration, Edge Function und GitHub Pages sowie die Prüfungen auf dem echten Gerät.
