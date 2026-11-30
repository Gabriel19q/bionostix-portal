# Übergabe Gabriel → Jan (Stand 30.11.2026, abends)

Für Jans Claude Code. Repository ist öffentlich: hier keine Logins, E-Mail-Adressen oder Kundendaten.
Die ausführliche Fassung mit Testkonten hat Gabriel Jan als Doc geschickt.

## Auf einen Blick
- ✅ Schritt 1–2 fertig, Schritt 3 fast fertig, Schritte 4–7 offen.
- 🔧 6 Fehler beim Testen gefunden, alle auf diesem Branch behoben (Tabelle unten). Nichts ist live.
- ▶️ **Weitermachen bei:** Schritt 3 Rest (Länderpreis Irak, „Check and publish“), dann Schritt 4 (Käufer).
- ⚠️ Vor dem Livegang entscheiden: siehe „Offen / zu entscheiden“.

## So geht es weiter (Jan)
1. `git pull` auf `marktplatz-etappe-1`, diese Datei und `SPEC.md` lesen.
2. Vorschau: https://deploy-preview-2--bionostix-portal.netlify.app – kurz prüfen, dass die Korrekturen laufen
   (z. B. Admin → Companies → Dokument öffnen; Länderpreis mit Länder-Auswahl).
3. Als TEST Seller: bei einem Angebot „Edit“ → „Prices for single countries“ → Iraq + Preis → „Save offer“.
   Dann „My offers“ → „Check and publish“ → Omeprazol und Magnesium veröffentlichen.
4. Weiter mit Schritt 4–7 der Testanleitung (Käufer-Katalog mit Irak-Preis, Anfrage, Gegenvorschlag,
   Rechnung, Status bis „Completed“, Product requests, Admin → Orders mit Provision).
5. Immer über die Vorschau-Adresse einloggen, nicht über portal.bionostix-germany.de (dort läuft noch das alte Modell).
6. Am Ende wieder eine Übergabe in diese Datei schreiben (`[skip netlify]`), dann übernimmt Gabriel.

## Wo wir stehen
- Getestet nach Jans Anleitung „Übergabe an Gabriel: Marktplatz testen“ (Stand 25.11.).
- Schritt 1 (Anmeldung, Mails) und 2 (Admin-Freigabe): fertig.
- Schritt 3 (Verkäufer-Angebote): fast fertig. Offen: Länderpreis Irak bei einem Angebot setzen;
  die zwei per Admin-Import vorbereiteten Angebote (Omeprazol, Magnesium, Status `draft`) über „Check and publish“ veröffentlichen.
- Schritte 4–7 (Käufer-Katalog/Anfrage, Bestellablauf, Product requests, Admin-Übersicht): offen. Noch keine `market_orders`.
- Testfirmen in der echten Datenbank: „TEST Seller GmbH“ (DE, Kauf+Verkauf, approved, 5 % Provision, S-63892)
  und „TEST Buyer LLC“ (Irak, Kauf, approved).

## Commits auf `marktplatz-etappe-1` (Autor Gabriel19q, Build/Lint/Tests grün, keine Migration)
| Commit | Befund | Lösung |
| --- | --- | --- |
| 4ac5c61 | Nach Login leeres „Company details“-Formular, obwohl Bewerbung angelegt (Login rief `router.push` + `router.refresh`, /portal lief 2× parallel, `claim_pending_application` gewann nur einmal) | Login: nur `router.replace`; /portal prüft vor dem Formular erneut `get_my_company` |
| 4ac5c61 | Bestätigungslink in anderem Browser → PKCE-Tausch scheitert → /login?error=confirmation ohne Hinweis | Hinweistext auf /login bei `error=confirmation` |
| 80293c6 | Admin-Dokument: `InvalidJWT … exp` (Signed URLs beim Seitenaufbau, 600 s) | Route `/documents/open?path=` erzeugt Signed URL beim Klick (60 s, Nutzersitzung, Storage-RLS unverändert); `lib/doc-link.ts`; genutzt in Admin-Companies, Admin- und Kunden-Bestelldetail |
| db7c040 | Upload-Maske: Feld verschwindet nach erstem gültigen Zeichen | `Draft.edited` (nicht gespeichert) hält bearbeitete Felder/Zeilen sichtbar |
| db7c040 | Einheit/Verpackungsland oft falsch | `autoComplete`: Einheit aus Darreichungsform; 8-stellige PZN → Verpackung „Germany“ (als Vorschlag) |
| fc0c955 | Länderpreis nicht speicherbar (Freitext-Land, leere Zeile blockiert) | Land als Select aus `COUNTRIES`; leere Zeilen in `validateDraft` und `draftToPayload` ignoriert |
| fc0c955 | Mail-Links aus der Vorschau → Live-Portal → 404 | `next.config.ts`: `PREVIEW_SITE_URL` = `DEPLOY_PRIME_URL` bei `CONTEXT` deploy-preview/branch-deploy; `lib/email.ts` nutzt es vor `NEXT_PUBLIC_SITE_URL`. Live unverändert |

Bitte in der Vorschau kurz gegenprüfen, dass die Mail-Links jetzt auf `deploy-preview-2--…` zeigen
(Netlify setzt `CONTEXT`/`DEPLOY_PRIME_URL` beim Build; falls nicht, Fallback ist wie bisher das Live-Portal).

## Offen / zu entscheiden (nicht umgesetzt)
- Vor Livegang: Freigegebene Marktplatz-Firmen können sich im alten Live-Portal einloggen (gleiche DB). Bis Livegang keine echten Firmen freigeben.
- Admin-Freigabe: „Saved“, aber Firma bleibt `applied`, wenn „Buyer/Seller access“ nicht auf approved. Vorschlag: Hinweis beim Speichern.
- /signup: „I want to buy“ ist vorab angehakt – gewollt?
- Irak-Importeur muss „Pharmaceutical wholesale licence“ hochladen – eher Importlizenz? (Gabriels To-do Nachweise je Rolle)
- Länderpreis beim Listen-Upload nur nach „Show all fields“ sichtbar.
- Etappe 2/3: Upload-Maske vereinfachen; Stammdaten per PZN füllen (Datenquelle Lauer-Taxe: Lizenz klären, Daten nie ins Repo).

## Aufräumen nach dem Test
- TEST Seller, TEST Buyer inkl. Angebote, Bestellungen, Gesuche; unbestätigtes Konto mit Domain-Tippfehler „otulook.de“.
- Bei TEST Seller liegen 2 Dokumente, die versehentlich ein echtes Kundendokument sind (Dateiname beginnt mit „Wholesales_License_“) → Einträge in `documents` und Dateien im Storage löschen.
- Frage an Gabriel: ältere Firma „Test Pharma GmbH“ (06.11.) auch löschen?

## Testdateien
`docs/testdaten/`: Dummy-PDFs für Nachweise, unformatierte Lagerliste (deutsche Spalten, absichtliche Lücken),
Tender-Gesuchsliste, Listen für „Import stock for seller“ und „Import product requests for buyer“. Alles erfunden.
