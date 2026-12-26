# Pilot: agentengestützte UI-Prüfung

Freigegeben durch Fabian am 17.12.2026. Pilot im Sammelpaket #68, UI-Standards #69 und konkret #71/#72. #73 bleibt der separate, freigegebene Bring!-Auftrag; keine produktiven Haushaltsdaten für Screenshots.

## Start eines Auftrags

In Codex das Repository `zefad3v/wachochemer` und den aktuellen main wählen. Die relevanten Issues und offenen PRs prüfen. Keine Doppelarbeit. Als Prompt verwenden:

> Bearbeite #71 und #72 gemäss den freigegebenen Produktentscheidungen und AGENTS.md. Nutze den UI-Prüfpilot in docs/ui-review-workflow.md. Delegiere ausdrücklich an Subagenten: Implementierung, unabhängige visuelle Prüfung sowie funktionale QA. Prüfer dürfen bei Bedarf abgegrenzte Unterprüfungen delegieren, falls die Laufzeit dies unterstützt. Halte die Agenten- und Iterationslimits ein. Nutze vorhandene Tests und synthetische Testdaten. Sichere die geprüften Referenzen gemäss #69, dokumentiere Abweichungen und erledige Tests, PR, Merge, Veröffentlichung und Liveprüfung eigenständig nach AGENTS.md. Bei Blockern nur den betroffenen Teil zurückstellen. Keine neue Produktentscheidung ohne Rücksprache vorwegnehmen.

Bei künftigen Aufträgen die Issue-Nummern und betroffenen Ansichten anpassen. In lokalen Codex-Clients können Rollen bei Bedarf als projektspezifische Agenten in `.codex/agents/` eingerichtet werden; keine neue permanente Konfiguration vor dem Pilotnachweis voraussetzen. Cloud-Fähigkeiten zuerst prüfen. Falls verschachtelte Delegation nicht verfügbar ist, koordiniert der Hauptagent die Unteraufgaben direkt; falls gar keine Subagenten verfügbar sind, getrennte Implementierungs- und Prüfphasen bzw. getrennte Aufgaben verwenden und die Einschränkung offen ausweisen.

## Verbindlicher Freigaberahmen

Vor jeder Rolle die [allgemeine Agentenrichtlinie](agent-governance.md) lesen und weitergeben. Ein Review-Befund erlaubt keine neue sichtbare Gestaltung. Bei Kontrast- oder Bedienproblemen zuerst eine Lösung im bereits freigegebenen Spielraum prüfen. Andernfalls konkrete Alternative mit Vergleich zur Entscheidung vorlegen und nur den betroffenen Teil zurückstellen. Koordinator prüft vor Merge alle sichtbaren Änderungen gegen die konkrete Freigabe; nicht zuordenbare Elemente zurücknehmen oder separat vorlegen. Tests und Referenzbilder sind keine nachträgliche Produktfreigabe.

UI-Prüfer und Entwickler melden auch nicht blockierende Verbesserungsideen und begründete Einwände gegen das freigegebene Soll aktiv, mit Befund, Nutzen, Empfehlung, Alternativen, Risiken und Priorität. Der Koordinator dokumentiert diese im zuständigen Issue/PR und legt sie dem Projektverantwortlichen in der Abschlussrückmeldung ausdrücklich vor. Beispiele: zusätzlicher aktiver Navigationsindikator oder Symbolkontur zur Erkennbarkeit. Begründung aus Prüfbelegen ableiten, nicht nachträglich vermuten; Vergleich vorlegen, keine Umsetzung ohne Freigabe.

## Ablauf und Zuständigkeiten

1. Koordinator ermittelt verbindliche Anforderungen aus UI-Standards, freigegebenen Issues und Referenzbildern. Formuliert messbare Kriterien je Ansicht und Zustand; unbekannte Designfragen nicht erfinden. Startet die getrennten Rollen und führt Ergebnisse zusammen.
2. Entwickler implementiert in einem abgegrenzten Branch/Worktree. Nur ein schreibender Agent je überlappender Datei; Prüfer arbeiten grundsätzlich lesend und melden konkrete Befunde mit Datei, Zustand, Soll/Ist und Reproduktionsschritt.
3. Unabhängiger UI-Prüfer rendert den aktuellen Stand in Browsern, erstellt Screenshots, vergleicht mit freigegebenen Referenzen (sobald vorhanden) und den messbaren Standards. Prüft Breite, Überlauf, Fokus, Touchflächen, Kontrast, Lesbarkeit, Layout und relevante Interaktionszustände. Unterprüfungen z. B. nach Gerät/Ansicht dürfen delegiert werden.
4. Entwickler korrigiert belegte Abweichungen. Prüfer kontrolliert erneut anhand derselben Kriterien. Keine Änderung von Sollwerten oder Referenzbildern, um Fehler zu verdecken.
5. Unabhängige QA prüft Funktionen, Regressionen, Daten- und Sicherheitsschutz, Testnachweise und Releasevoraussetzungen. Koordinator integriert erst nach bestandenen erforderlichen Prüfungen und veröffentlicht/prüft live gemäss AGENTS.md. Echte Geräte- und Dienstabnahmen nicht durch Browser-Simulationen ersetzen.

## Grenzen des Piloten

- Maximal 3 gleichzeitig aktive Subagenten (Hauptagent nicht mitgezählt).
- Maximale Delegationstiefe 2 (Hauptagent Tiefe 0, direkte Subagenten Tiefe 1, deren Subagenten Tiefe 2). Nur tatsächlich verfügbare Delegationsfunktionen nutzen; keine nicht dokumentierte Config-Option voraussetzen.
- Maximal 3 Korrekturdurchläufe pro abgegrenztem Arbeitspaket nach Erstimplementierung; dieselben Agenten nach Möglichkeit wiederverwenden. Keine unkontrollierte Rekursion; Koordinator protokolliert Gesamtzahl gestarteter Agenten und Durchläufe, verhindert doppelte Arbeit und stoppt bei fehlendem Fortschritt, Ressourcenlimit oder nicht behebbarer Abweichung. Kein neuer Agent allein zur Wiederholung derselben erfolglosen Prüfung.
- Bei verbleibenden relevanten Abweichungen keinen Erfolg vortäuschen, Problem mit Belegen dokumentieren. Unabhängige freigegebene Arbeit fortsetzen. Mehr Durchläufe oder erweiterte Agentenlimits nur nach begründeter neuer Entscheidung.
- Einfache isolierte Korrekturen bleiben Einzelagenten-Aufgaben; Pilot nicht als Pflicht für jede Änderung.

## Referenzbilder und visuelle Regression

Nach Umsetzung der freigegebenen #71/#72 und Prüfung nach #69 Referenzbilder erstellen, nicht den fehlerhaften Altstand als Soll festschreiben. Ablage `docs/ui-reference/` mit Index (Ansicht, Zustand, Viewport, Browser/Engine, Commit, Fixture, Datum und Freigabestatus). Referenzen je nach verfügbarer Testumgebung in 390 × 844 (Portrait), 844 × 390 (Landscape), 1280 × 800 (Desktop), zusätzlich schmale Breite 340 px und Tablet gezielt prüfen; 200 % Zoom als funktionale Prüfung. Tages-/Wochenansicht, Kochbuch, Rezeptdetail, Rezepteditor, Kochmodus und Einstellungen; Einkaufstransfer erst nach #73. Relevante Fokus-, Dialog-, Leer- und Fehlerzustände ergänzen.

Playwright mit stabiler Testumgebung, festgelegten Testdaten/Datum, Fonts, Browser-Version, deaktivierten Animationen soweit sinnvoll. Dynamische Bild-/Zeitbereiche nur gezielt maskieren; keine realen Haushaltsdaten, keine Geheimnisse. Bildvergleich ergänzt messbare DOM-/CSS- und Funktionstests; keine starre Pixelgleichheit zwischen Browser-Engines. Automatische Screenshots sind keine echten iPhone-Aufnahmen; diese separat kennzeichnen. Referenzänderungen nur bei nachvollziehbarer freigegebener Designänderung oder dokumentierter technischer Korrektur der Referenz; Reviewer dürfen das Soll nicht eigenständig lockern. Neue Referenzen zur Abnahme vorlegen, danach versionieren; nicht als bereits freigegeben ausgeben.

## Auswertung des Piloten

Im #69 und im Implementierungs-PR festhalten: tatsächlich eingesetzte Rollen/Agentenzahl und maximale Tiefe, parallel oder sequenziell, Iterationen, Ausgangs- und Endbefunde, Tests, Screenshot-Links, verbliebene Abweichungen, verfügbare Laufzeit-/Verbrauchsdaten (falls sichtbar), Geräteabnahme und Releasezustand. Nutzen und Aufwand beurteilen und erst danach eine dauerhafte Ausweitung auf weitere Aufgaben/Projekte empfehlen.
