# Qualitätsrunde #104

Geprüfter Stand `6746f3a3fcdebd20767a14bb966f53a28ce6a569`. Browser und Datenbank liefen lokal mit synthetischen Haushalten. Die Bilder dokumentieren die Prüfung und eine Entwurfsvariante. Persönliche Freigabe in iPhone-Safari und installierter PWA steht aus.

## Hauptnavigation

PR #100 fügte den 10 × 2 CSS-Pixel grossen aktiven Strich hinzu. Er bietet eine zusätzliche sichtbare Unterscheidung. Die ursprüngliche Motivation ist unbelegt. PR #100 enthielt bereits weiche Schatten für aktive Symbole. PR #101 ergänzte am mobilen Dock vier versetzte dunkle Schatten, im Code mit hellen Rezeptfotos begründet. #102 hält fest, dass Zusatzstrich und dunkle Symbolkonturen zur Umsetzung gehören und nicht freigegeben sind.

| Geprüft | Befund |
| --- | --- |
| Form und Bedienfläche | Je 54 × 54 px mit Radius 27 in Portrait und Desktop, je 48 × 48 px mit Radius 24 im kompakten Querformat. Abstand 8 px. |
| Symbole und Glas | Tabler Free 3.61.0, 28 × 28 px, nicht skalierender Strich 1,5 px. Fläche 50 %, aktive Tönung 30 %, Blur 2 px, Sättigung 140 %, Kontur 5 %, Lichtreflex 10 %, Aussenschatten 75 %. |
| Zustand und Fokus | Zugängliche Namen «Wochenplan» und «Kochbuch», Wechsel von `aria-current`. Tastaturfokus sichtbar, 2 px Kontur mit 2 px Abstand. Nominaler Kontrast der Kontur zum dunklen Fokusschatten 13,28:1. Screenreader-Nachweis steht aus. |

![Vergleich des Kontrasts](vergleich-kontrast.png)

![Vergleich in Portrait, Landscape und Desktop](vergleich-layout.png)

Die Stichprobe misst die volle helle Iconfarbe gegen ein kleines Flächenfeld oberhalb des Symbols. Bei Ist und Soll stimmen die gemessenen Flächen überein. Die dunkle Kante im Ist verbessert auf Weiss die sichtbare Trennung. Die nominelle Kantenfarbe kontrastiert dort mit 15,31:1 zur aktiven Fläche und 5,99:1 zur inaktiven. Diese Werte belegen weder die Wirksamkeit jeder antialiasierten Kante noch die Notwendigkeit gegenüber anderen Lösungen.

| Untergrund | Soll, Symbol aktiv / inaktiv | Soll, aktive zu inaktiver Fläche | Vorschlag, Symbol aktiv / inaktiv |
| --- | --- | --- | --- |
| Weiss, künstlicher Grenzfall | 1,02 / 2,61 | 2,56 | 3,32 / 7,85 |
| Fast schwarz, künstlicher Grenzfall | 8,25 / 14,47 | 1,75 | 9,20 / 15,25 |
| Helles synthetisches Rezeptbild | 3,17 / 8,28 | 2,61 | 6,16 / 12,66 |
| Dunkles synthetisches Rezeptbild | 4,92 / 11,38 | 2,31 | 7,44 / 14,12 |

Die Rezeptbild-Fälle verwenden zwei Tonwerte eines vorhandenen synthetischen Testbilds in der bestehenden App-Hintergrundebene. Auf hellem Bild ist der Abstand der aktiven Iconfarbe zur 3:1-Schwelle klein. Der reine Weissfall ist ein absichtlich direkter Extremhintergrund. Die Werte geben weder eine Häufigkeit realer Fälle noch eine vollständige Zugänglichkeitsabnahme an.

**Empfehlung für Fabian.** Wichtig ist zuerst eine Geräteprüfung des freigegebenen Solls im hellen und dunklen Kochbuch sowie nach schnellen Wechseln. Die Kontur im Ist hilft gegen helle Flächen und verändert sichtbar den Symbolcharakter. Die Variante mit lokaler Abdunklung ohne Zusätze erreicht im weissen Extremfall beim Symbol 3:1, verdunkelt aber das Glas sichtbar und liefert mit 2,37:1 dort keine eigenständig überzeugende Trennung nur über die Flächen. Aufwand für einen CSS-Prototyp klein, Aufwand für die geräteübergreifende Prüfung höher. Falls das Soll in der App nicht genügt, eine konkret getestete, auf den betroffenen Hintergrund begrenzte Kontrastlösung zur Freigabe vorlegen. Separate Gerätesichtung auch für Safe Areas, Fokus und Daumenerreichbarkeit.

## Rezeptimport

- Duplikate, bewusste separate Speicherung, erneute Bestätigung bei neuem Treffer zwischen Vorschau und Speicherung, Fortschritt, Fehler und Entwurfserhalt bestanden im synthetischen DOM.
- Text-, Link- und Fotoimport, Nährwerte, Bildkorrektur und OCR-Prüfung bestanden in Chromium mit simulierten Antworten. Lokale Edge-Tests und sieben PGlite-Suiten prüfen Zugriff, Haushaltsgrenzen und den Speicherablauf mit Auth-Fixtures. Echte Anmeldung, Dienstverarbeitung und Persistenz mit realen Konten bleiben eine separate Abnahme.
- Der Mengencheck verfolgt gemischte Bruch-, Dezimal- und Bereichsmengen sowie Einheiten und zusammengesetzte Zutaten vom Parser über die Rezeptvalidierung bis zu `cookingTotals` mit zwei Mahlzeiten. `0.5 Koriander` bleibt zur Prüfung stehen, während `½ Bund Koriander` als 0,5 Bund erhalten bleibt. 0,5 Stück bei drei von vier Basisportionen ergeben 0,375 und werden als 0,38 angezeigt.
- Der Koriander-Originalbefund aus #68 ist damit nicht erklärt. Relevante QA-Nachprüfung in #70 mit Originalquelle bzw. synthetischer Wiederholung, Rohentwurf, Einheit, Basisportion und Zielportion. Aufwand klein, sofern diese Angaben vorhanden sind. Risiko eines Fixes ohne diese Angaben wäre eine Mengenregression durch pauschale Rundung oder erfundene Einheiten. Es ergab sich kein sicherer Fehlerkorrekturkandidat.

## Reproduktion

Die Befehle aus der Repository-Wurzel des geprüften Stands ausführen. `WACHOCHEMER_ROOT` kann auf einen separaten sauberen Checkout dieses Stands zeigen. `PLAYWRIGHT_MODULE` kann auf eine lokal installierte Playwright-Version zeigen. Die Screenshots wurden mit Playwright und Chromium 156.0.8078.79, DPR 1 und de-CH erstellt.

```sh
npm ci
npm test
npm run test:database
npm run test:online
RECOVERY_RELOAD=1 npm run test:online
deno test --no-lock --node-modules-dir=none --allow-env tests/recipe-import-edge.ts
node scripts/check-data.mjs
node scripts/build.mjs
node scripts/build-recipe-index.mjs
node docs/issue-104/synthetic-quantity-check.mjs
REVIEW_OUT=../issue104-browser-output node docs/issue-104/review.mjs
REVIEW_OUT=../issue104-browser-output python docs/issue-104/assemble.py
```

107 Node-Einzeltests, sieben SQL-Suiten, Online-/Recovery-DOM und zwei synthetische Deno-Edge-Tests bestanden. Chromium-Suiten `production-browser`, `issue71-browser`, `bring-browser`, `issue63-browser` und `issue59-browser` mit OCR bestanden. Datengeneratoren lieferten identische Dateien. Die öffentlichen Dateien `index.html`, `styles.css` und `app.js` unter `/wachochemer/prototype/` stimmten bytegenau mit dem getesteten Stand überein.
