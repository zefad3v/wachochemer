# Gemeinsame UI-Regeln für Wa chochemer

Diese Datei beschreibt Sollzustände, die sich im Browser prüfen lassen. Die Beispiele verwenden den Rezepteditor und die Rezeptwahl im Wucheplan.

| Element | Regel | Beispiel im Projekt |
| --- | --- | --- |
| Dialog | Der Titel und die Aktion zum Schliessen stehen oben. Bei langen Eingaben bleiben Titel und Hauptaktion beim Scrollen greifbar. | «Rezept bearbeiten» zeigt «Vorschau öffnen», die Vorschau zeigt «Im Haushalt speichern». |
| Formular | Einspaltig auf kleinen Displays. Zwei Spalten für lange Formulare, sobald beide genügend Platz haben. Beschriftungen bleiben über den Feldern. Felder und wichtige Touchaktionen sind mindestens 44 px hoch. | Der Rezepteditor wird ab 760 px zweispaltig und höchstens 900 px breit. Auf schmalen Displays folgen Zutaten und Zubereitung unter den Rezeptdaten. |
| Rezeptzeile | Foto oder Platzhalter in gleicher Grösse, Titel mit bis zu zwei sichtbaren Zeilen, bekannte Dauer darunter. Die ganze Zeile ist anklickbar. Der gewählte Eintrag hat zusätzlich ein Häkchen. | Beim Bearbeiten einer Mahlzeit öffnet «Wechseln» die Suche. Die Ergebniszeilen sind mindestens 72 px hoch. |
| Wochenaktionen | Tagesansicht und Wochenansicht zeigen am gleichen Ort die Aktionen für die dargestellte Woche. | «Einkauf» und «Woche drucken» stehen oberhalb des Plans. |
| Druck | Lesbare Schrift, weisser Hintergrund und Platz für handschriftliche Ergänzungen. Das Datum gehört aufs Blatt. | Der Kühlschrankplan zeigt sieben Tage mit Zmittag und Znacht im A4-Hochformat. |

## Beispiel für einen Abnahmetest

1. Bei 1280 und 390 px Browserbreite «Rezept bearbeiten» öffnen. Die Felder sind vollständig sichtbar und der Dialog lässt sich mit Tastatur und Touch bedienen.
2. Im Wucheplan eine Mahlzeit mit Rezept öffnen und «Wechseln» wählen. Ein langer Titel und ein fehlendes Foto verändern die Ausrichtung der Trefferliste nicht. Nach der Auswahl klappt die Liste ein.
3. In der Tagesansicht «Einkauf» öffnen. In der Wochenansicht denselben Zeitraum öffnen und dann «Woche drucken» wählen. Die Druckvorschau zeigt die sieben Tage der ausgewählten Woche.
