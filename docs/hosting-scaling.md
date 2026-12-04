# Wachochemer: Hosting und Skalierung

Stand: 4. Dezember 2026. Status: Entscheidungsgrundlage, keine beschlossene Migration. Preise und Kontingente aus dem bisherigen Vergleich, vor Bestellung erneut prüfen.

## Hostingvergleich

| Variante | Monat | Jahr | Wartung |
| --- | ---: | ---: | --- |
| Cloudflare Pages + Supabase Free | CHF 0 | CHF 0 | Gering |
| Infomaniak VPS Lite | CHF 2.70 | CHF 32.40 | Mittel |
| Hetzner CX23 (4 GB) | EUR 5.49 | EUR 65.88 | Hoch |
| Hetzner CX33 (8 GB) | ca. EUR 8.49 | EUR 101.88 | Hoch |
| Cloudflare + Supabase Pro | USD 25 | USD 300 | Gering |
| Eigenes NAS | Zusätzlicher Strom | Variabel | Hoch |

Preise ohne gegebenenfalls anfallende Steuern, IPv4, Backups, Domain, SMTP, KI API und Zusatzspeicher. Die Varianten sind funktional nicht gleichwertig. Über drei Jahre ergeben sich bei konstanten Preisen CHF 97.20 für Infomaniak, EUR 197.64 bzw. EUR 305.64 für Hetzner und USD 900 für Supabase Pro.

## Infomaniak VPS Lite

Einstiegsangebot: 1 vCPU, 2 GB RAM, 20 GB NVMe, Root-Zugriff, Schweizer Rechenzentrum. Interessant für einzelne Hintergrunddienste oder ein kleines Backend. Vollständiges selbstverwaltetes Supabase ist dafür unterdimensioniert.

| Supabase Self-Hosting | Minimum | Empfohlen |
| --- | ---: | ---: |
| CPU | 2 Kerne | 4 Kerne |
| RAM | 4 GB | 8 GB |
| SSD | 40 GB | 80 GB |

## Supabase Free: Kapazitäten

| Ressource | Kontingent |
| --- | ---: |
| Monatlich aktive Benutzer | 50’000 |
| Datenbank | 500 MB |
| Dateispeicher | 1 GB |
| Edge Function Aufrufe pro Monat | 500’000 |
| Gleichzeitige Realtime-Verbindungen | 200 |
| Monatlicher Datentransfer | 5 GB + 5 GB Cache |

Voraussichtlich werden Rezeptbilder, Datentransfer und Rezeptimporte früher zum Engpass als die Zahl der Benutzer. Auch Pausierung inaktiver Projekte und Backup-Verfügbarkeit vor öffentlichem Betrieb prüfen.

## Vorgeschlagene Zielarchitektur

- Cloudflare Pages: Frontend, PWA, HTTPS und CDN.
- Supabase: PostgreSQL, Authentifizierung, Haushalte, Rezepte, Dateispeicher.
- Optional Infomaniak VPS: Rezeptimport, Hintergrundprozesse und gegebenenfalls Bring-Anbindung. Browserbasierte Importe mit Playwright sind denkbar; RAM-Bedarf und Parallelität testen.
- Externe Backups: Datenbank und Bilder sichern; Wiederherstellung regelmässig testen. Eigenes NAS als mögliches Backupziel, nicht als bevorzugter öffentlicher Produktionsserver.

Geschätzte Einstiegskosten: CHF 0 bis 2.70 monatlich, ohne Zusatzdienste.

## Skalierungsphasen

| Phase | Infrastruktur |
| --- | --- |
| Private Nutzung | Kostenloses Hosting |
| Weitere Haushalte | Cloudflare + Supabase Free |
| Öffentliche Beta | Bei Bedarf zusätzlicher VPS |
| Etablierte Anwendung | Supabase Pro oder ausreichend dimensionierter eigener Server |

## Offene technische Prüfung

- Tatsächliche Architektur und Abhängigkeiten im Repository analysieren; insbesondere Build, Laufzeit, Auth, Datenbank, Storage und Rezeptimport.
- Kompatibilität mit Cloudflare Pages und VPS prüfen; Migrationsaufwand und allfällige Änderungen an Auth, Redirects und PWA bewerten.
- Nutzung und Kosten für Bilder, Bandbreite, Import, KI und E-Mail messen.
- Bei VPS-Betrieb Updates, Firewall, TLS, Secrets, Monitoring, Backups und Wiederherstellung sicherstellen.
- Lasttests und Kosten pro aktivem Haushalt als Grundlage für Tarifwechsel durchführen.

## Empfehlung

Noch keinen Server bestellen. Zuerst bestehende Infrastruktur und Migrationsfähigkeit verifizieren. Kostenloses verwaltetes Hosting bevorzugen, solange es die Anforderungen erfüllt. VPS gezielt ergänzen, wenn ein konkreter Engpass nachgewiesen ist. Die vorgeschlagene Architektur wurde noch nicht gegen den Quellcode verifiziert.

## Anbieter und weiterführende Informationen

- [Infomaniak VPS Lite](https://www.infomaniak.com/de/hosting/vps-lite)
- [Hetzner Cloud](https://www.hetzner.com/cloud/)
- [Supabase Pricing](https://supabase.com/pricing)
- [Supabase Self-Hosting mit Docker](https://supabase.com/docs/guides/self-hosting/docker)
- [Cloudflare Pages](https://pages.cloudflare.com/)

Die Zahlen wurden aus dem vorangegangenen Hostingvergleich übernommen und für dieses Dokument nicht erneut recherchiert.
