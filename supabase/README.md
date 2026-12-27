# Gemeinsamer Haushalt

> Aktueller Release- und Betriebsstand vom 22. November 2026 siehe [Produktiver Alpha-Betrieb](../docs/production.md). Historische Abnahmeangaben unten bleiben als Nachweis erhalten.

## Produktiver Alpha-Stand, 22. November 2026

Das Frontend ist über die Projekt-Hauptadresse erreichbar. Auth-Rücksprünge und Einladungslinks verwenden weiterhin den bestehenden App-Pfad. Das Projekt hostet private Haushaltsrezepte mit Bildlinks, Mengenbereichen, Bund und optionaler Aktivzeit. Import und E-Mail-Versand sind als Edge Functions eingerichtet. Mailvorlagen verwenden Deutsch (Schweiz). Ein echter Geräte- oder Zustelltest wird nur mit separatem Nachweis als abgeschlossen geführt.

## Einladung und Startzustand, 20. November 2026

Der Startbildschirm steht bereits im HTML. Bis SDK, gespeicherte Sitzung und
Haushalt geladen sind, bleiben App und Anmeldeformulare ausgeblendet. Bei einem
Startfehler erscheint die Anmeldung mit Fehlermeldung; bei längerem Laden ist ein
Neuladen möglich. Das verkürzt keine Netzwerklaufzeit, verhindert aber Eingaben
während der automatischen Anmeldung.

`household_invitation_preview(uuid)` liefert vor der Anmeldung ausschliesslich
E-Mail und Haushaltsname einer gültigen Einladung. Der zufällige UUID-Link dient
hier bewusst als Zugriffsnachweis. Die Implementierung liegt als eng begrenzte
Definer-Funktion im privaten Schema, mit einer Invoker-Hülle im öffentlichen
Schema. `anon` erhält Schema-Usage und Execute nur für diese Vorschau, keine
Tabellenrechte oder Ausführungsrechte für andere private Funktionen. Unbekannte,
abgelaufene und zurückgezogene Einladungen liefern `null`. Die Annahme bleibt an
bestätigte E-Mail, passende Kontoadresse und gegebenenfalls AAL2 gebunden.

Die E-Mail wird in Anmeldung und separater Registrierung vorausgefüllt. Der
Haushaltsname bleibt vor der Annahme sichtbar. Die Registrierung öffnet ohne
vorherige Formulareingaben, prüft dann Passwort und Wiederholung und bewahrt den
Einladungsparameter im Bestätigungslink. Ein anderes angemeldetes Konto bekommt
einen Hinweis zum Kontowechsel. Bei einer ausstehenden Einladung wird keine
zusätzliche Haushaltserstellung angeboten.

Prüfungen: `npm test`, `npm run test:database`, `npm run test:online` und
`RECOVERY_RELOAD=1 npm run test:online`. Die neuen DOM-Fälle prüfen langsame
Sitzungswiederherstellung, Einladungsvorschau, Registrierung, Annahme, falsches
Konto und Fehlerfälle. SQL-Fixtures prüfen die Vorschau ohne Tabellenzugriff
und die unveränderte Zugriffssperre bei der Annahme. Echte iPhone-PWA und die
Bestätigungsmail auf Jasmines Gerät bleiben separat manuell abzunehmen.

Die folgenden Einrichtungsnotizen enthalten auch historische Zustände.

Die App unter `prototype/` verwendet Supabase Auth und PostgreSQL, sobald `prototype/backend-config.js` eine Projekt-URL und einen öffentlichen Schlüssel enthält. Ohne Konfiguration bleibt die bisherige lokale Vorschau verfügbar. Eine teilweise Konfiguration sperrt die App mit einer Fehlermeldung.

## Verhalten

- Anmeldung mit E-Mail und Passwort, E-Mail-Bestätigung und Passwortreset.
- Optionale TOTP-Zwei-Faktor-Anmeldung. Wer einen verifizierten Faktor aktiviert hat, braucht für jeden Haushaltszugriff eine AAL2-Sitzung. Ein zweiter Authenticator kann als Ersatz eingerichtet werden. Es werden keine eigenen Recovery-Codes erzeugt.
- Mehrere Logins pro Haushalt und mehrere Haushalte pro Konto. Alle Mitglieder können planen, Einstellungen ändern, einladen und Mitglieder entfernen. Das letzte Mitglied kann den Haushalt nicht verlassen.
- Personenanzahl und Portionsvorgaben sind unabhängig von der Anzahl der Logins.
- Einladungen sind an die bestätigte E-Mail-Adresse gebunden und sieben Tage gültig. Die App kann sie direkt per SMTP verschicken oder den Link zum Teilen anzeigen. Aktive Links bleiben beim erneuten Versand gültig. Bestätigungsmails und Passwortresets laufen über Supabase Auth.
- Wucheplan, Portionsvorgaben pro Rezept und zusätzliche Einkaufsartikel werden gemeinsam gespeichert. Die App lädt Änderungen bei Fensterfokus und spätestens beim nächsten 10-Sekunden-Intervall, solange kein Menüeditor geöffnet ist. Es gibt keinen Offline-Schreibpuffer.
- Jede Mahlzeit und die Haushaltseinstellungen haben eine Versionsnummer. Veraltete Änderungen werden abgewiesen. Der Entwurf bleibt erhalten; „Aktuelle Stand lade“ bietet einen ausdrücklichen Neustart der Bearbeitung an.
- Resten reservieren Mengen einer früheren Mahlzeit desselben Haushalts. Eine Transaktion verhindert doppelte Reservierungen oder das Löschen einer weiterhin verwendeten Quelle.
- „Lokale Plan übernäh“ importiert den vorhandenen Browserplan ausdrücklich in einen leeren gemeinsamen Plan. Ein fehlgeschlagener Import wird vollständig zurückgerollt, ein identischer Wiederholungsversuch bleibt folgenlos. Ungeklärte Legacy-Portionen müssen vorher im lokalen Prototyp bereinigt werden. Lokale Personen-/Portionsvorgaben und Einkaufszusätze werden dabei nicht automatisch übernommen.
- Rezepttexte und Bilder bleiben die öffentlichen, versionierten JSON-/Bilddateien im Repository. Resten verwenden die Bildreferenz des Ursprungsrezepts. Favoriten, Archivportionen und Anzeigevorlieben bleiben browserbezogen.

## Einrichtung eines eigenen Wachochemer-Projekts

Das Projekt `wachochemer` ist in der Organisation `zefad3v` eingerichtet, Region Zürich (`eu-central-2`), Projekt-Ref `gikbeszvxvqqobdqujzz`. Die öffentliche Browserkonfiguration verweist auf dieses Projekt. Beide Migrationen wurden am 18. November 2026 angewandt. Der gemeinsame Onlinebetrieb ist noch nicht veröffentlicht, da Mailversand, erste Login-Adresse und die echte Anmeldung noch ausstehen. Keine Zugangsdaten anderer Projekte wiederverwenden.

1. Ein separates Supabase-Projekt für Wachochemer auswählen oder erstellen. Die Migrationen in `migrations/` nach Dateiname aufsteigend anwenden. Nur `public` als Anwendungsschema exponieren; `wachochemer_private` bleibt intern. Bei Verwendung der Supabase CLI zuerst `supabase init` und `supabase link --project-ref <wachochemer-ref>` ausführen, dann `supabase db push`. Alternativ können die beiden Transaktionsdateien im SQL Editor des bestätigten Projekts ausgeführt werden.
2. Unter Auth Hooks den PostgreSQL-Hook **Before User Created** auf `public.before_user_created` setzen und aktivieren. Die Migration allein aktiviert den Hook im Auth-Dienst nicht. Damit sind Registrierungen nur für die interne Freigabeliste oder eine noch gültige Haushaltseinladung möglich.
3. Die E-Mail des ersten Kontos administrativ freigeben. Im folgenden SQL den Platzhalter ersetzen und die Adresse korrekt als SQL-String quoten. Diese Liste ist nicht über die öffentliche API erreichbar.

   ```sql
   insert into wachochemer_private.signup_allowlist (email)
   values (lower(btrim('deine-adresse@example.invalid')))
   on conflict do nothing;
   ```

4. Auth mit E-Mail/Passwort aktivieren, E-Mail-Bestätigung verlangen und eine Mindestpasswortlänge von mindestens 8 setzen. TOTP Enrollment und Verification aktivieren. Die private Anwendung erlaubt die Registrierung über den Hook; `enable_signup` darf deshalb nicht global ausgeschaltet werden.
5. Die endgültige HTTPS-Adresse des Prototyps als Site URL setzen. Die exakten Rücksprungpfade samt Einladungsparameter in die erlaubten Redirect URLs aufnehmen, beispielsweise `https://<host>/wachochemer/prototype/` und `https://<host>/wachochemer/prototype/?invite=*`. Die Registrierung mit Link, E-Mail-Bestätigung auf einem zweiten Gerät und Passwortreset müssen mit der tatsächlichen Adresse geprüft werden. Entwicklungsadressen separat und eng begrenzt freigeben.
6. Einen eigenen SMTP-Absender für Bestätigungen und Passwortreset einrichten. Der Standard-Maildienst von Supabase ist für den regulären Versand an Haushaltsmitglieder nicht ausreichend. SMTP-Zugangsdaten bleiben in Supabase und gehören nicht ins Repository.
7. Die öffentlichen Verbindungswerte setzen und die Browserkonfiguration erzeugen.

   ```sh
   export WACHOCHEMER_SUPABASE_URL='https://<wachochemer-ref>.supabase.co'
   export WACHOCHEMER_SUPABASE_PUBLISHABLE_KEY='sb_publishable_<public-key>'
   npm run configure:backend
   ```

   Das Skript akzeptiert einen Publishable Key oder einen alten `anon`-JWT. Secret Keys, `service_role`-JWTs und URLs mit eingebetteten Zugangsdaten werden zurückgewiesen. Die erzeugte Datei ist bewusst öffentlich; den Datenzugriff sichern die serverseitigen Prüfungen.
8. Den konfigurierten Stand auf der bestätigten HTTPS-Adresse veröffentlichen. Das erste Konto registrieren, E-Mail bestätigen, Haushalt erstellen und Personen erfassen. Anschliessend eine zweite Person einladen und gemeinsam prüfen. Wer beide Authenticator-Zugänge verliert, benötigt die administrative Wiederherstellung im Supabase-Projekt.

Als App-Adresse ist `https://zefad3v.github.io/wachochemer/prototype/` im Dashboard gespeichert. Die erlaubten Rücksprünge sind exakt diese Adresse und dieselbe Adresse mit `?invite=*`. Das ist die vorgesehene Zieladresse nach Veröffentlichung; die Änderungen auf PR #20 sind noch nicht auf GitHub Pages veröffentlicht.

Der Auth-Hook `public.before_user_created` ist im Dashboard aktiviert. E-Mail/Passwort und E-Mail-Bestätigung sind eingeschaltet, die Mindestpasswortlänge wurde auf acht Zeichen gesetzt. Anonyme Anmeldungen sind ausgeschaltet. TOTP ist aktiviert; bis zu zehn Faktoren pro Konto sind erlaubt. Die AAL1-Sitzungsbegrenzung nach Anmeldung bei aktiviertem MFA ist eingeschaltet.

Ein tatsächlicher Registrierungsversuch ohne Freigabe/Einladung über den öffentlichen Auth-Endpunkt wurde mit HTTP 403 und „Für die Registrierung brauchst du eine Haushaltseinladung.“ abgewiesen. Dabei wurde kein Konto angelegt. Damit ist auch die Anbindung des Hooks an Supabase Auth geprüft.

Die erste Login-Adresse ist freigegeben. Custom SMTP ist mit Infomaniak und einem Gerätepasswort eingerichtet. Die erste Bestätigungsmail ist beim Nutzer angekommen. Bestätigung und gemeinsame Nutzung mit zwei regulären Konten sind noch zu prüfen. Die deutschen Vorlagen für Bestätigung und Passwortwiederherstellung liegen in templates/confirmation.html und templates/recovery.html. Im Supabase-Dashboard werden ihre Inhalte und die Betreffe «Wa chochemer: E-Mail-Adresse bestätigen» und «Wa chochemer: Passwort zurücksetzen» separat gepflegt. Der Bestätigungslink verwendet weiterhin {{ .ConfirmationURL }}.

## Versand von Haushaltseinladungen aktivieren

1. Die Migration `20261119194713_household_invitation_mail.sql` im bestätigten Wachochemer-Projekt anwenden. Bestehende Einladungen und ihre Ablaufdaten bleiben erhalten.
2. Unter **Edge Functions → Secrets** `INVITE_SMTP_USERNAME` mit der vollständigen Infomaniak-Postfachadresse und `INVITE_SMTP_PASSWORD` mit einem Gerätepasswort dieses Postfachs hinterlegen. Ein eigenes Gerätepasswort für Einladungen erlaubt getrenntes Widerrufen. Wenn der bestehende Absender vom Login abweicht, optional `INVITE_SMTP_FROM` mit der beim Postfach eingerichteten Absenderadresse setzen. Die separaten Secrets ändern den bestehenden Auth-Versand nicht.
3. `supabase/functions/send-household-invitation/index.ts` als `send-household-invitation` mit aktiviertem JWT-Gateway bereitstellen. Supabase stellt `SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` serverseitig bereit. Die Funktion verbindet sich per TLS mit `mail.infomaniak.com:465` und erzeugt Links zur fest hinterlegten GitHub-Pages-Adresse. Die Browseränderung erst nach der Migration und dem Funktions-Deploy veröffentlichen.
4. Mit einem eigenen Testempfänger den Eingang der Einladung und das Öffnen des Links prüfen. «Verschickt» zeigt die SMTP-Annahme an. Bei nicht bestätigtem Versand bleibt der Link in der App zum Teilen verfügbar.

Die Versandreservierung prüft die Mitgliedschaft und die AAL2-Anforderung mit dem JWT der anfragenden Person. Sie erzwingt eine Minute Abstand pro Einladung und höchstens zwölf Versuche je Konto innerhalb eines Stundenfensters. Nur der Server kann die SMTP-Annahme als Versandzeitpunkt speichern.

## Abnahme der eingerichteten Datenbank

Die SQL-Regressionen `shared_households.sql` und `online_app.sql` liefen erfolgreich auf dem echten Supabase PostgreSQL 17.12. Die Prüfungen enthalten Haushalte mit mehreren Konten, fremde Haushalte, bestätigte und unbestätigte E-Mails, AAL1/AAL2, Einladungen, Entzug der Mitgliedschaft, Versionskonflikte, Restenreservierungen und atomaren Import. Sämtliche Fixtures wurden zurückgerollt; danach waren `auth.users`, Haushalte, Mitgliedschaften und Mahlzeiten leer.

Mit dem tatsächlichen öffentlichen Publishable Key wurden die REST-Zugriffe auf alle vier Anwendungstabellen und der Snapshot-RPC ohne Anmeldung geprüft. Alle fünf Zugriffe wurden mit `42501` abgewiesen. Auf allen öffentlichen Anwendungstabellen ist RLS aktiviert. Die private Freigabeliste ist weder für `anon` noch für `authenticated` lesbar oder beschreibbar; sämtliche Tabellenrechte wurden explizit entzogen. Der pauschale Hinweis von `list_tables` auf fehlendes RLS in diesem privaten Schema ist daher kein Beleg für öffentliche Erreichbarkeit. Die Supabase-Sicherheits- und Performance-Advisors meldeten nach den Migrationen keine Befunde.

Diese Prüfung verwendet SQL-Testkonten innerhalb zurückgerollter Transaktionen. Die echte Registrierung, E-Mail-Zustellung, Authenticator-Einrichtung und gemeinsame Nutzung mit zwei regulären Logins stehen weiter aus.

## Lokal prüfen

```sh
npm ci
npm test
npm run test:database
npm run test:online
npm run build:auth
```

`test:database` führt die Migrationen und SQL-Regressionstests in echtem PostgreSQL über PGlite aus. Die Tabellen und JWT-Funktionen von Supabase Auth sind dort Test-Fixtures. Geprüft werden getrennte Haushalte, Einladungen, bestätigte E-Mails, AAL1/AAL2, Mitgliedsentzug, Schreibrevisionen, Restenreservierungen, atomarer Import und Registrierungshook.

`test:online` führt die tatsächlichen App-Module in einer DOM-Testumgebung aus. Supabase Auth und RPC-Transport sind simuliert. Die Prüfung umfasst Login, Haushalt, wiederholte Speicherung, Versionskonflikte mit Neuladen, Einladung, Authenticator-Abbruch, 2FA-Challenge, Passwortreset und verspätete Schreibantworten nach dem Abmelden.

Die Workflow-Datei `check-backend.yml` führt diese Prüfungen aus und kontrolliert den reproduzierbaren Browser-SDK-Build. Der Rezeptgenerator und die App benötigen zur Laufzeit keinen Buildserver. Nur für Entwicklung und Tests ist `npm ci` nötig.

Für eine wegwerfbare Supabase-Testdatenbank können die SQL-Dateien zusätzlich mit `psql -X -v ON_ERROR_STOP=1 -f <datei>` ausgeführt werden. Jede Datei verwendet eine Transaktion mit abschliessendem Rollback. Keine Testkonten in einer produktiven Datenbank anlegen.

## Noch erforderliche echte Abnahme

Die lokalen Tests ersetzen die Dienstintegration nicht. Nach der Projektverbindung sind diese Abläufe mit zwei echten Konten zu prüfen.

- Registrierung mit und ohne Einladung, E-Mail-Bestätigung, Passwortreset.
- Zwei Mitglieder sehen und ändern denselben Plan. Ein fremder Haushalt bleibt unzugänglich.
- Gleichzeitige Änderung derselben Mahlzeit und gleichzeitige Restenreservierungen.
- Mitglied entfernen, Einladungslink widerrufen oder ablaufen lassen.
- TOTP aktivieren, neu anmelden, falschen Code ablehnen, Ersatzfaktor und Deaktivierung prüfen.
- Netzverlust beim Speichern, erneutes Laden und Import nach einem Verbindungsabbruch.
- iPhone/Safari im Hoch- und Querformat, insbesondere Anmeldung, Dialogscrollen und Rezeptbild.

Die gemeinsame Browserumgebung konnte den lokalen Vorschauport nicht erreichen. Die DOM-Prüfung ist erfolgreich, eine visuelle Browserabnahme dieses Online-Standes ist deshalb noch ausstehend.

## Referenzen

- [Passwort-Anmeldung](https://supabase.com/docs/guides/auth/passwords)
- [TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp)
- [Registrierungshook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)
- [Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks)
- [Eigener SMTP-Versand](https://supabase.com/docs/guides/auth/auth-smtp)

## Rezepteditor und Import

Die öffentlichen Rezepte kommen aus `data/recipes`. Wer das Projekt betreut, ergänzt sie per Pull Request. Ein Import oder ein manuell gespeichertes Rezept ist ausschliesslich für den gewählten Haushalt sichtbar. Beide Quellen erscheinen im selben Chochchistli. Der Wochenplan referenziert private Rezepte mit stabiler UUID und Präfix `haushalt-`. Private Rezepte erzeugen keine öffentliche Bring!-URL. Zutaten können über die bestehende Einkaufsliste kopiert werden.

**Inbetriebnahme nach Releasefreigabe**

1. Migration `20261120164410_household_recipes.sql` auf dem Projekt Wachochemer anwenden. Bestehende Rezeptdateien und Pläne bleiben kompatibel. Die Rezepte im Haushalt werden über dieselbe Mitgliedschaftsprüfung und MFA-Regel wie der Plan geschützt.
2. Edge Function `recipe-import` aus diesem Repository ausrollen. Wie bei der Einladungsfunktion validiert PostgREST den Benutzer-Token im RPC und prüft die Mitgliedschaft. Bei asymmetrischen Auth-Schlüsseln die alte Gateway-JWT-Prüfung deaktivieren. Die Funktion selbst verlangt einen Bearer-Token und eine erfolgreiche Reservierung, bevor sie Quellen oder OpenAI aufruft.
3. Für die KI in den Edge Function Secrets `OPENAI_API_KEY` eines OpenAI-API-Projekts setzen. Optional `OPENAI_RECIPE_MODEL` für ein Responses-Modell mit Structured Outputs setzen. Standard ist `gpt-6-luna`. Schlüssel ausschliesslich serverseitig hinterlegen. Erfassen und strukturierter Linkimport funktionieren unabhängig vom KI-Schlüssel. Das gilt auch bei Auswahl von «Mit KI importieren», wenn nur ein Link vorliegt und vollständige strukturierte Rezeptdaten verfügbar sind.
4. Frontend freigeben. Auf dem iPhone ein Rezept aus einem Link übernehmen, eine Menge korrigieren und die Vorschau bestätigen. Mit einem zweiten Konto im selben Haushalt suchen, einplanen und im Kochmodus öffnen. Mit eingerichtetem API-Schlüssel zusätzlich einen eingefügten Rezepttext prüfen.

Der Linkimport unterstützt öffentliche HTTPS-Quellen und prüft jeden Redirect. Für Quellen ohne lesbare strukturierte Rezeptdaten kann die KI den Seiteninhalt oder eingefügten Text auswerten. Titel, Portionen, Zeiten, Mengen und Schritte erscheinen als prüfbarer Entwurf. Standardlimit pro UTC-Tag sind 100 Importversuche pro Haushalt, davon höchstens 10 mit KI. Auch pro Konto sind höchstens 10 KI-Versuche möglich.

`npm run test:database` prüft Isolation, MFA, Mengenvalidierung, Konflikte und Duplikate. `npm run test:online` prüft Vorschau, Speicherung und Konfliktbehandlung mit simuliertem Backend. Der Edge-Test läuft mit Deno über `deno test --allow-env tests/recipe-import-edge.ts` und simuliert Anbieterantworten. Für einen Rollback zuerst die vorherige Frontend-Version wieder ausliefern. Die additive Tabelle erhalten, damit erfasste Haushaltsrezepte verfügbar bleiben.

## Anbieterunabhängiger Rezeptimport, 22. November 2026

Öffentliche HTTPS-Seiten werden ohne Anbieterliste eingelesen. Jeder Redirect wird erneut geprüft. DNS-Adressen werden auf öffentliche Ziele beschränkt und für die TLS-Verbindung festgehalten. Interne Adressen, Zugangsdaten in URLs und andere Ports sind gesperrt. Fehlende Rezeptdaten, nicht erreichbare Seiten und Grössenlimits ergeben eine Rückmeldung. Bei KI-Text plus Link wird das Rezeptbild zusätzlich versucht; ein Bildfehler verhindert den Textimport nicht. Kochkarussell wurde mit vier Portionen, zwölf Zutaten, drei Schritten, 10/20/30 Minuten und Bild geprüft.

## Transportkorrektur für die Edge-Laufzeit

Der HTTPS-Import verbindet sich mit der geprüften öffentlichen IP über Deno.connect und startet TLS mit dem ursprünglichen Hostnamen. Zertifikatsprüfung und SNI bleiben aktiv. Der Supabase-Edge-Runtime fehlen die Node-HTTPS-Option lookup und die neuere TCP-Proxy-Option von Deno.createHttpClient. Deshalb genügt ein Test mit aktuellem Deno allein nicht. Der Curry-Abruf samt zwölf Zutaten, drei Schritten, Zeit und Bild wurde am 22. November direkt in der bereitgestellten Supabase-Funktion verifiziert. Temporäre Diagnoserouten sind anschliessend entfernt worden.

### Fotoimport

Für Rezeptseiten muss das konfigurierte Responses-Modell Bildeingaben mit `detail: high` und Structured Outputs gemeinsam unterstützen. Pro Import gilt das vorhandene KI-Haushaltslimit. Die Funktion übermittelt bis zu vier ausgerichtete JPEG-Seiten in einem Aufruf mit `store: false`. Derselbe Aufruf liefert den Rezeptentwurf und optional `draft.dishPhoto`. `pageIndex` zählt ab 0 in der Reihenfolge der gesendeten JPEGs. `x` und `y` beginnen links oben, `width` und `height` sind Ausdehnungen. Die horizontalen Werte sind Anteile der gesamten JPEG-Breite, die vertikalen Anteile der gesamten Höhe. Bei unsicherer Erkennung gibt das Modell `null` zurück. Die Funktion behandelt fehlende oder ungültige Vorschläge ebenfalls als `null`.

Die App schneidet das Gerichtfoto lokal aus und zeigt es direkt in der Vorschau. Über «Bearbeiten» lassen sich der Ausschnitt korrigieren, das Bild ersetzen oder entfernen. Die App hält die Rezeptseiten nur im geöffneten Entwurf. «Im Haushalt speichern» speichert ausschliesslich das optimierte Rezeptbild im vorhandenen privaten Rezeptdatensatz. Gedruckte Quellenangaben, Ernährungsmerkmale und lesbare Nährwerte stehen im editierbaren Beschreibungsfeld.

#### Veröffentlichung für Issue #63

1. Nach PR-Freigabe `recipe-import` aus dem freigegebenen Stand auf das zugeordnete Projekt Wachochemer ausrollen, bevor GitHub Pages das neue Frontend veröffentlicht. Dafür aus dem Repository-Stamm `supabase functions deploy recipe-import --project-ref gikbeszvxvqqobdqujzz` ausführen. Die bestehende JWT-Gateway-Einstellung für diese Funktion beim Deploy beibehalten. Falls die Gateway-Prüfung deaktiviert ist, `--no-verify-jwt` mitgeben. Der Benutzer-Token und die Haushaltsmitgliedschaft werden weiterhin beim Import-RPC geprüft. Die vorhandene Rezeptfoto-Migration deckt das Datenformat ab.
2. Nach Veröffentlichung im vorgesehenen Testhaushalt auf der produktiven App eine selbst erzeugte Rezeptseite mit Gerichtfoto oben und Text unten importieren. Die Vorschau muss das Gerichtfoto sofort zeigen. Den Ausschnitt ändern, speichern, die App neu laden und das Foto im Kochbuch, Rezeptdetail und Wucheplan prüfen. Den Ablauf mit einem Gerichtfoto auf Seite 2 sowie einem Entwurf ohne Gerichtfoto wiederholen. Einen Entwurf mit Bild abbrechen und prüfen, dass kein Rezept entstanden ist.
3. iPhone Safari und die installierte iPhone-PWA separat mit Kamera und Mediathek abnehmen. Gerät, iOS-Version und Ergebnis im PR festhalten.

Der bisherige Client kann die zusätzliche Antwort-Eigenschaft ignorieren. Das neue Frontend kann mit der vorherigen Edge Function weiterhin Rezepte importieren und manuelle Ausschnitte speichern. Der automatische Vorschlag setzt die neue Funktionsversion voraus.

Die lokale Browserregression läuft aus dem Repository-Stamm mit `node tests/issue63-browser.mjs`. Dafür Playwright mit Chromium bereitstellen. Eine externe Installation lässt sich über `PLAYWRIGHT_MODULE` und `CHROMIUM_PATH` einbinden. Die Regression verwendet lokal gezeichnete JPEG-Testseiten, echte Canvas-Kodierung und einen simulierten Haushalts- und KI-Dienst. Der Deno-Test prüft die Schema-Erweiterung und die Behandlung ungültiger Vorschläge. Der produktive End-to-End-Test mit dem konfigurierten KI-Modell und die iPhone-Abnahme laufen nach der Veröffentlichung.

### Veröffentlichung für Issue #66

1. PR #64 freigeben und integrieren. Die zugehörige Edge Function `recipe-import` gemäss [Issue #63](#veröffentlichung-für-issue-63) vor dem zugehörigen Frontend veröffentlichen. Das automatische Gerichtfoto mit einer synthetischen Fotoquelle prüfen. Ein fehlendes Gerichtfoto erst mit diesem bereitgestellten Stand erneut diagnostizieren.
2. Nach Freigabe von #66 das Supabase-Projekt Wachochemer (`gikbeszvxvqqobdqujzz`) und den Migrationsstand prüfen. `20261215160000_recipe_nutrition.sql` aus dem freigegebenen Branch in Reihenfolge nach den bereits freigegebenen Migrationen anwenden. Mit verknüpfter Supabase CLI zuerst `supabase db push --dry-run` prüfen und danach `supabase db push` ausführen. Die Migration ersetzt den privaten Speicher-RPC, validiert das optionale JSON-Objekt und erhält gespeicherte Nährwerte, wenn ältere Clients den Schlüssel weglassen. Ein ausdrückliches JSON-`null` entfernt die Angaben beim regulären Speichern. Die Migration enthält keinen Backfill.
3. Aus demselben freigegebenen Stand `supabase functions deploy recipe-import --project-ref gikbeszvxvqqobdqujzz` ausführen. Die bestehende JWT-Gateway-Einstellung gemäss #63 beibehalten. Die Edge Function liefert das zusätzliche Feld optional und ältere Clients können es ignorieren. Mit Testkonto und Testhaushalt zuerst Link-, Text- und Fotoantwort prüfen. Bei mehreren Fotoseiten auch den Ausschnitt aus einer Folgeseite prüfen.
4. Erst danach den #66-PR auf `main` integrieren und GitHub Pages veröffentlichen lassen. Falls GitHub den PR nach einem Squash von #64 auf `main` umstellt, den #66-Commit auf den neuen `main`-Stand übernehmen und die Integration erneut prüfen. PR #65 kann unabhängig freigegeben werden. PR #53 benötigt seine eigene Integration und Migration.
5. In der bereitgestellten App im Testhaushalt die synthetische Rosenkohl-Spaghetti-Fixture importieren und prüfen. Vier Portionen, pro Portion 594 kcal, 18 g Fett, 88 g Kohlenhydrate und 19 g Eiweiss. Danach bearbeiten, einen Wert auf 0 setzen, speichern und neu laden. Auch ein Rezept ohne Angaben, einen abgebrochenen Import, zwei gleichzeitige Bearbeitungen und die Sicht eines zweiten Haushalts testen. Die Fotoabnahme mit dem konfigurierten KI-Modell sowie Safari und die installierte PWA auf einem echten iPhone separat protokollieren.

Bei einem Frontend-Rollback die additive Migration beibehalten. Die vorherige Oberfläche zeigt die Nährwerte nicht an und ihre regulären Schreibvorgänge bewahren sie. Falls der Import zurückgerollt werden muss, die freigegebene Funktionsversion aus #64 wieder ausrollen. Die App kann auch Antworten ohne Nährwertfeld verarbeiten.

Für die lokale Abnahme `npm ci`, `npm test`, `npm run test:database`, `npm run test:online` und `RECOVERY_RELOAD=1 npm run test:online` ausführen. Der Edge-Test läuft mit `deno test --no-lock --node-modules-dir=none --allow-env tests/recipe-import-edge.ts`. `node tests/issue63-browser.mjs` prüft zusätzlich Vorschau, Bearbeitung, Speicherung, Kochmenge, Abbrechen, Revisionen und Bildübernahme. Mit `NUTRITION_SCREENSHOTS=<verzeichnis>` erzeugt der Browserlauf die Abnahmebilder. `CHECK_OCR=1 node tests/issue59-browser.mjs` wiederholt die Fotoimport-Regression mit Lesbarkeitsprüfung. PGlite, simulierte Dienste und Chromium ersetzen die Abnahme im bereitgestellten Supabase-Projekt und auf dem echten Gerät nicht.

### Rezeptimport mit Duplikatprüfung (#70)

Vor dem Frontend die Migration `20261216160000_recipe_duplicate_confirmation.sql` im zugeordneten Supabase-Projekt anwenden. Die bestehende vierparametrige RPC bleibt verwendbar. Die Überladung mit `confirmed_duplicates` erlaubt einen eigenen neuen Datensatz auch bei identischer Quelle. Sie prüft unter derselben Haushaltssperre wie der Schreibvorgang, ob die bestätigten IDs alle weiteren exakten Quelltreffer im Haushalt abdecken. Mitgliedschaft, AAL, Datenvalidierung, Versionskontrolle und Wiederholbarkeit eines Schreibvorgangs gelten weiter. Die Migration ändert keine gespeicherten Rezeptdaten.

Die Importvorschau zeigt Quell-, Titel- und Inhaltstreffer aus dem ausgewählten Haushalt. Ein zusätzlicher Treffer beim Aktualisieren vor dem Speichern verlangt einen weiteren bewussten Speicherschritt. Quellen ohne Schreibbestätigung werden weiterhin abgewiesen, wenn sie im selben Haushalt bereits vorhanden sind. Titel- und Inhaltsvergleiche sind Hinweise aus dem Haushaltssnapshot. Für diese Ähnlichkeiten gibt es keine Eindeutigkeitsregel.

Zum Mengenhinweis aus #68 wurde die zitierte Anzeige lokal nachgestellt. Ein fehlerhafter Grunddatensatz mit Name `0.5 Koriander`, Menge `0.5` und Einheit `piece` erzeugt bei 3 aus 4 Portionen exakt `0.375 Stück`. Die bestehende Einkaufsdarstellung zeigt daraus `0.38 Stück` neben dem unveränderten Namen. Die Aggregation erfindet weder eine Einheit noch eine zweite Zahl. Der frühere Importparser akzeptierte eine Zeile wie `0.5 Stück 0.5 Koriander` direkt in dieser fehlerhaften Struktur. Solche doppelten Bruch- oder Dezimalangaben bei Stück bleiben jetzt als unklare Originalzeilen zur Korrektur sichtbar. `0.5 Koriander` alleine bleibt ebenfalls klärungsbedürftig. Explizite Angaben wie `½ Bund Koriander` und `0,125 Stück Limette` bleiben berechenbar. Die Anzeige rundet wie bisher, die Berechnung behält den Zahlenwert. Der Originaldatensatz und seine Quelle aus #68 waren für die Reproduktion nicht verfügbar. Vorhandene Rezeptzeilen bei diesem Muster anhand der Originalquelle im Editor korrigieren.

Für die Dienstabnahme mit zwei Testkonten desselben Haushalts dieselbe Quelle bewusst als zweites Rezept speichern und prüfen, dass die erste Rezept-ID und ihr Inhalt erhalten bleiben. Anschliessend denselben Link in einem separaten Haushalt sowie Foto-, Text- und Linkimport mit Fehler und erneutem Versuch prüfen. Die Migration kann vor dem Frontend eingespielt werden. Sobald bestätigte Kopien bestehen, lässt sich der frühere Unique-Index auf Quellen ohne einen separaten Datenentscheid nicht wiederherstellen. Eine ältere Frontend-Version hat für diese Kopien keine eigene Duplikatwarnung.

## Bring!-Sammeltransfer für #73

Der Dienst ist für das Wachochemer-Projekt `gikbeszvxvqqobdqujzz` vorgesehen. Die produktive Aktivierung steht aus. Supabase schreibt HTML aus GET-Antworten der Standarddomain in `text/plain` um. Die Redaktion vollständiger Bearer-URLs in den Zugriffs- und Plattformlogs ist für eine geeignete, diesem Projekt zugeordnete Route noch zu belegen. GitHub Pages liefert die synthetische Testfixture. Der Projektschalter `shoppingExportEnabled` bleibt bis zur Abnahme aus. [Supabase-Entwicklungshinweise](https://supabase.com/docs/guides/functions/development-tips) · [Praxistest #81](https://github.com/zefad3v/wachochemer/issues/81)

### Daten und Zugriff

Die Edge Function akzeptiert `householdId`, `requestId` und eine begrenzte Liste typisierter Zutaten. Der Datenbank-RPC prüft die bestätigte E-Mail, AAL2 bei aktiviertem Faktor und die Mitgliedschaft im Zielhaushalt. Höchstens zehn noch gültige Exporte pro Konto und zwanzig pro Haushalt sind gleichzeitig erlaubt. Ein identischer Versuch nutzt während der Laufzeit dasselbe Exportobjekt. Ein Versuch mit geänderten Zutaten braucht eine neue Request-ID. Die Tabelle enthält Zutaten und interne Zugriffsschlüssel. Der öffentliche Abruf erhält ausschliesslich Zutaten und generische Rezeptmetadaten.

Die URL enthält zwei zufällig erzeugte UUIDs ohne Trennzeichen und eine HMAC-SHA-256-Signatur. Die Datenbank speichert den Zufallswert ohne Signatur. Der Lese-RPC ist nur für den serverseitigen Dienst freigegeben. Wiederholte Abrufe sind vor Ablauf erlaubt. Die Gültigkeit wird bei jedem Abruf geprüft. Der Cron-Job entfernt abgelaufene Zeilen alle fünf Minuten. Ungültige und abgelaufene Links antworten mit HTTP 404. Die Funktion protokolliert keine Token, Daten oder URLs.

### Reihenfolge zur Dienstfreigabe

1. Eine vorhandene HTTPS-Route eindeutig Wachochemer zuordnen. Mit einem wertlosen synthetischen Marker den externen HTML-Content-Type und die Redaktion von Pfad, Query, Referrer und sonstigen URL-Feldern in sämtlichen Ingress-, Edge- und Analyseprotokollen prüfen. Die Anforderung gilt auch für Fehlerantworten und Middleware.
2. Die additive Migration anwenden. Die Erzeugung bleibt bis zum atomaren SQL-Skript `supabase/bring-export-cron.sql` gesperrt. Das Skript auf demselben Projekt ausführen und einen erfolgreichen Joblauf im Cron-Dashboard prüfen.
3. `BRING_EXPORT_SIGNING_KEY` als 32 kryptografisch zufällige Bytes in 64 Kleinbuchstaben-Hexzeichen in den Projekt-Secrets hinterlegen. `BRING_EXPORT_PUBLIC_URL` auf die geprüfte öffentliche HTTPS-Adresse der Funktion ohne abschliessenden Token setzen. `bring-shopping-export` mit deaktivierter Gateway-JWT-Prüfung für den öffentlichen GET-Pfad bereitstellen. Der POST verwendet den Benutzer-JWT und führt die Authentisierung und Autorisierung im Datenbank-RPC aus. Der Service-Key bleibt in der Edge Function.
4. Mit getrennten synthetischen Testkonten prüfen: berechtigter Haushalt, fremder Haushalt, AAL1/AAL2, Mengen, Ablauf, physische Löschung, wiederholte Abrufe, Sicherheitsheader und öffentliche HTML-Antwort. Mit einer separaten Bring!-Testliste auf dem iPhone zusätzlich Abbruch, Wiederholung, Einzelrezept, «Meine Rezepte» und abgelaufenen Rücklink dokumentieren. Die öffentlich an Bring! übergebene URL in Testnachweisen redigieren.
5. Danach `shoppingExportEnabled: true` in der öffentlichen Browserkonfiguration veröffentlichen. Zur Rücknahme den Frontend-Schalter deaktivieren, die Funktion bzw. deren öffentliche Route schliessen und den Erzeugungs-RPC sperren. Den Cron-Job während der Bereinigung beibehalten.
