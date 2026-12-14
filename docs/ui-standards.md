# Gemeinsame UI-Regeln für Wa chochemer

Diese Datei beschreibt Sollzustände, die sich im Browser prüfen lassen. Die Beispiele verwenden den Rezepteditor und die Rezeptwahl im Wucheplan.

| Element | Regel | Beispiel im Projekt |
| --- | --- | --- |
| Dialog | Der Titel und die Aktion zum Schliessen stehen oben. Bei langen Eingaben bleiben Titel und Hauptaktion beim Scrollen greifbar. | «Rezept bearbeiten» zeigt «Vorschau öffnen», die Vorschau zeigt «Im Haushalt speichern». |
| Formular | Einspaltig auf kleinen Displays. Zwei Spalten für lange Formulare, sobald beide genügend Platz haben. Beschriftungen bleiben über den Feldern. Felder und wichtige Touchaktionen sind mindestens 44 px hoch. | Der Rezepteditor wird ab 760 px zweispaltig und höchstens 900 px breit. Auf schmalen Displays folgen Zutaten und Zubereitung unter den Rezeptdaten. |
| Rezeptzeile | Foto oder Platzhalter in gleicher Grösse, Titel mit bis zu zwei sichtbaren Zeilen, bekannte Dauer darunter. Die ganze Zeile ist anklickbar. Der gewählte Eintrag hat zusätzlich ein Häkchen. | Beim Bearbeiten einer Mahlzeit öffnet «Wechseln» die Suche. Die Ergebniszeilen sind mindestens 72 px hoch. |
| Wochenaktionen | Tagesansicht und Wochenansicht zeigen am gleichen Ort die Aktionen für die dargestellte Woche. | «Einkauf» und «Drucken» stehen als beschriftete Icon-Schaltflächen rechts im bestehenden Kopfbereich. Unter 360 px bündelt «Wochenaktionen» beide Funktionen. |
| Druck | Lesbare Schrift, weisser Hintergrund und Platz für handschriftliche Ergänzungen. Das Datum gehört aufs Blatt. | Der Kühlschrankplan zeigt sieben Tage mit Zmittag und Znacht im A4-Hochformat. |

Die Hauptnavigation sitzt auf schmalen und breiten Ansichten unten. Wochenpfeile stehen neben der Tagesleiste. In der Wochenansicht umschliessen sie den Datumsbereich. Die Wischgeste bleibt auf schmalen Ansichten verfügbar.

## Tastaturfokus

Der Fokusrahmen sitzt am bedienbaren Element. Er ist 2 CSS-Pixel breit, hat 2 CSS-Pixel Abstand zur Elementkante und verwendet `--lime` (`#d8e8b4`). Die gemeinsamen CSS-Variablen `--focus-width` und `--focus-offset` definieren die Masse. Der Browser zeigt den Rahmen über `:focus-visible` an.

Rund um das Element müssen mindestens 4 CSS-Pixel für den aussenliegenden Rahmen frei bleiben. Beschriftungen und umschliessende Elemente dürfen ihn nicht abschneiden. Bei einem nativen Auswahlfeld gehört der Rahmen zum Feld. Das geöffnete Optionsmenü zeichnet das Betriebssystem. Bei einer zusammengesetzten Suchleiste liegt der Fokusrahmen für das Eingabefeld um die ganze Leiste. Eigenständige Aktionen behalten ihren eigenen Fokusrahmen.

## Beispiel für einen Abnahmetest

1. Bei 1280 und 390 px Browserbreite «Rezept bearbeiten» öffnen. Die Felder sind vollständig sichtbar und der Dialog lässt sich mit Tastatur und Touch bedienen.
2. Im Wucheplan eine Mahlzeit mit Rezept öffnen und «Wechseln» wählen. Ein langer Titel und ein fehlendes Foto verändern die Ausrichtung der Trefferliste nicht. Nach der Auswahl klappt die Liste ein.
3. In der Tagesansicht «Einkauf» öffnen. In der Wochenansicht denselben Zeitraum öffnen und dann «Drucken» wählen. Die Druckvorschau zeigt die sieben Tage der ausgewählten Woche.
4. Im Menüeditor mit Tab «Datum» und «Mahlzeit» fokussieren. Bei 340, 390 und 1280 px ist der Rahmen um beide Felder vollständig sichtbar.
