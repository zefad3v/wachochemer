# Bring!-Testvorbereitung für #73

Die [synthetische HTML-Testdatei](../tests/fixtures/bring/synthetic-recipe.html) übernimmt die Vorlage aus dem [Review von PR #76](https://github.com/zefad3v/wachochemer/pull/76#issuecomment-7784297936). Sie liegt ausserhalb von Rezeptarchiv und Seitengenerator. Die Vorgaben zur Oberfläche stehen in den [UI-Standards](ui-standards.md). Für die spätere Wochenaggregation gelten die Mengenregeln aus [#70 / PR #75](https://github.com/zefad3v/wachochemer/pull/75).

`node --test tests/bring-fixture.test.mjs` prüft die sichtbaren Zutatenzeilen, Schema.org-JSON-LD, den eigenen Rezeptparser und den Aufbau des offiziellen Deeplinks. Die vier erwarteten Zeilen sind 250 g Reis, 0.75 Stück Pflicht-Limette, 0.5 Stück optionale Limette und 0.375 Bund optionaler Koriander. Die optionalen Anteile bleiben in separaten Zeilen. «(optional)» ist Teil des Zutatenstrings und Gegenstand der App-Abnahme.

## Offene iPhone-Abnahme

Es ist keine freigegebene, öffentlich erreichbare Wachochemer-Testumgebung nachgewiesen. Die dokumentierte GitHub-Pages-Adresse ist die Produktionsumgebung. Für diese Testdatei liegt deshalb keine öffentliche Adresse vor. Vor dem App-Test braucht es eine freigegebene HTTPS-Testadresse, von der ein externer GET ohne Anmeldung HTTP 200 und `Content-Type: text/html` samt Fixture liefert.

1. Auf dem iPhone eine separate Bring!-Liste «Wachochemer Test» verwenden.
2. Den offiziellen Deeplink mit der URL-codierten Testadresse, `source=web`, `baseQuantity=1` und `requestedQuantity=1` einmal öffnen.
3. Die vier Mengen und die Kennzeichnung der optionalen Teilmengen in der Importvorschau sowie auf der Testliste getrennt erfassen. Prüfen, ob Bring! die Limettenzeilen zusammenführt, rundet oder die Kennzeichnung entfernt. Zusätzlich «Meine Rezepte» und den Rücklink prüfen.
4. Danach den Einzeltransfer aus PR #76 mit synthetischen Rezepten prüfen. Abbruch, Rückkehr, Wiederholung und die Zusammenführung gleicher Zutaten in der Testliste separat protokollieren.

Die lokalen Tests betreffen Format, Mengen und Linkaufbau. Der externe HTML-Abruf und die Übernahme in Bring! stehen aus.
