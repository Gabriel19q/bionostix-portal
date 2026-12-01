# Übergabe Jan → Gabriel (Stand 01.12.2026, abends)

Für Gabriels Claude Code. Repository ist öffentlich: hier keine Logins, E-Mail-Adressen oder Kundendaten.
Testkonten wie gehabt (hast du Jan geschickt). Immer über die Vorschau einloggen:
https://deploy-preview-2--bionostix-portal.netlify.app/login

## Auf einen Blick
- ✅ Deine 6 Korrekturen sind drin. Jan hat die Angebotsmaske und die Preislogik umgebaut (siehe „Was neu ist“).
- ⏳ Test: Schritt 1–2 fertig, **Schritt 3 Rest bis 7 offen** – das ist jetzt deine Aufgabe.
- ✅ Datenbank: Migrationen 26 und 27 sind live eingespielt. Nichts ist auf `main`, das Live-Portal ist unverändert.
- ▶️ **Deine Aufgaben stehen unten, in dieser Reihenfolge.**

## Was neu ist (Entscheidungen Jan, 01.12.2026; Details in SPEC.md)
1. **Ein Preis pro Angebot.** Länderpreise sind aus Maske, Vorlage und Katalog entfernt (Tabelle bleibt in der DB).
2. **Preisvorschläge:** Häkchen je Angebot „Accept price proposals from buyers“ (Standard: Yes). Käufer kann dann in der
   Anfrage einen niedrigeren Preis vorschlagen; die Anfrage ist zu seinem Preis verbindlich, der Verkäufer nimmt an, lehnt ab
   oder macht einen Gegenvorschlag. Mehr als 15 % unter Angebotspreis: rote **Warnung**, Absenden bleibt möglich.
3. **Angebotsmaske in Blöcken:** Product, Stock, Price, Delivery; zugeklappt „More details“ und „Restrictions“.
   Einschränkungen heißen jetzt „Sell only to buyers based in“ / „Delivery allowed to“ (No restriction / Only these / All except).
4. **Entfernt:** „Registered in“ und „MA holder“. **MOQ ist Pflicht** (1 = keine Mindestmenge); alte Angebote ohne MOQ zeigen „No minimum“.
5. **Anfrage:** Endbestimmungsland freiwillig, Vorgabe „Not specified“. Im Kommentarfeld steht kein Hinweis mehr zum Firmennamen (nur „e.g. further requirements“).
6. **Katalog:** Preis bleibt rechts, Unterzeile nur „Manufacturer: …“, MOQ immer sichtbar; Verkäufer sehen den Hinweis,
   dass eigene Angebote dort nicht erscheinen.
7. **Admin → Companies:** „+ Add and approve“ fügt einer Firma nachträglich einen Bereich hinzu (z. B. IVD).
8. **E-Mails** laufen über das IONOS-Postfach info@ (SMTP in Netlify und Supabase eingerichtet).
9. **Aufgeräumt:** Die zwei Einträge des versehentlich hochgeladenen echten Kundendokuments bei TEST Seller sind aus der
   Datenbank gelöscht. Die Dateien selbst müssen noch im Supabase-Storage gelöscht werden (Aufgabe 1).

## Deine Aufgaben (bitte der Reihe nach)

**1. Echte Kundendatei im Storage löschen (5 Min., wichtig: Datenschutz)**
Supabase → Storage → Bucket `documents` → Ordner `pending` → Ordner `610b8acf-…` → die 2 Dateien, die auf
`Wholesales_License_…pdf` enden, löschen. Nichts anderes löschen. Fertig, wenn die 2 Dateien weg sind.

**2. Schritt 3 fertig testen (als TEST Seller)**
- „My offers“ → „Check and publish“ → die 2 vorbereiteten Angebote (Omeprazol, Magnesium) veröffentlichen. Dabei muss jetzt eine MOQ eingetragen werden.
- Ein Angebot über „Edit“ öffnen: Blöcke ansehen, „Restrictions“ aufklappen, „Accept price proposals“ bei einem Angebot auf „No“ stellen, speichern.
- Fertig, wenn alle Angebote „Active“ sind und eines „Fixed price“ hat.

**3. Schritt 4: Katalog und Anfrage (als TEST Buyer)**
- „Product offering“: Angebote sichtbar, Preis rechts, „Price proposals accepted“ bzw. „Fixed price“, MOQ-Feld.
- „Send request“ ohne Preisvorschlag, Endbestimmungsland „Not specified“ → absenden.
- Zweite Anfrage mit Preisvorschlag: erst einen Preis > 15 % darunter eintippen (Warnung muss erscheinen), dann absenden.
- Beim „Fixed price“-Angebot darf es kein Preisvorschlags-Feld geben.
- Fertig, wenn 2 Anfragen unter „My orders“ stehen und der Verkäufer je eine Mail bekommen hat.

**4. Schritt 5: Bestellung bis „Completed“**
- Als TEST Seller „Incoming orders“: Anfrage mit Preisvorschlag zeigt „Price proposal from the buyer …“.
- Einmal Gegenvorschlag (Häkchen „Also update my offer“ ausprobieren), als Käufer annehmen.
- Danach sieht der Verkäufer Name, Adresse und Lizenzen des Käufers; Lizenz-Link öffnet.
- Rechnung hochladen (Typ „Invoice“) → Käufer sieht den Verkäufernamen.
- „Payment received“ → „Shipped“ mit Sendungsnummer → „Completed“. Käufer bekommt je eine Mail, Links führen in die Vorschau.
- Eine weitere Anfrage ablehnen (mit Grund), eine zurückziehen lassen.

**5. Schritt 6: Product requests (als TEST Buyer und Admin)**
Wie in der Testanleitung (Jans Übergabe-Seite): einzelnes Gesuch mit Jahresmenge, Liste `docs/testdaten/TEST_Gesuchsliste_Buyer.xlsx`
hochladen, Treffer prüfen, „Send request“ aus einem Treffer; Admin → „Import product requests for buyer“ mit
`TEST_Admin_Import_Buyer.xlsx`, Käufer bestätigt.

**6. Schritt 7: Admin-Übersicht**
- Admin → Orders: Wert und Provision (5 % bei TEST Seller) stimmen, Monatsübersicht unten.
- Admin → Companies: bei TEST Seller „+ Add and approve“ → Sell: In-vitro diagnostics. Danach muss IVD bei „Add one offer“ wählbar sein.

**7. Befunde zurückschreiben**
Fehler und Wünsche oben in diese Datei unter einer neuen Überschrift „Befunde Gabriel (Datum)“, mit Schritt und kurzem Satz.
Dann committen mit `[skip netlify]` und Jan Bescheid geben. Bitte bis dahin keine Datenbank-Migration einspielen,
ohne vorher `list_migrations` zu prüfen (letzte live: 27).

## Deine offenen Punkte außerhalb des Tests (aus SPEC.md, „To-dos für Gabriel“)
- **Nachweise je Rolle und Bereich festlegen** – inkl. deiner Frage: Importeur aus Irak soll statt „Pharmaceutical wholesale licence“ eher „Import licence“ hochladen?
- **IVD bei der Anmeldung:** Was soll das IVDR-Häkchen genau bestätigen, welche Dokumente brauchen IVD-Käufer und -Verkäufer?
- **Dokumente je Angebot:** Excel „Bionostix-Dokumente-je-Bereich.xlsx“ durchgehen.
- **Alte Testfirma „Test Pharma GmbH“ (06.11.)** löschen ja/nein? (Kurz an Jan.)
- **Mollie-Konto** anlegen (Etappe 3: Karte, Abo, Rechnungen).
- **Vercel aufräumen** und in Supabase die Redirect-URL `https://bionostix-portal.vercel.app/**` entfernen.

## Noch zu entscheiden (Jan und Gabriel gemeinsam)
- Admin-Freigabe: „Saved“, aber Firma bleibt `applied`, wenn Käufer-/Verkäuferzugang nicht auf approved steht → Hinweis beim Speichern einbauen? (Vorschlag: ja)
- /signup: „I want to buy“ vorab angehakt lassen? (Vorschlag: ja)
- Später: Kommentare des Käufers an den Verkäufer erst nach Admin-Freigabe zeigen (Anonymität). Steht in SPEC.md unter „später“.

## Vor dem Livegang (nicht Teil dieses Tests)
Rechtstexte vom Anwalt (Terms of use inkl. Vertraulichkeit/Nichtumgehung, Seller terms inkl. Provision, Datenschutz),
erste echte Verkäuferkonten mit Bestand, Testdaten löschen, dann Freigabe durch beide und Veröffentlichung (15 Netlify-Credits).
Bis zum Livegang keine echten Firmen freigeben (gleiche Datenbank wie das alte Live-Portal).

## Testdateien
`docs/testdaten/` (von Gabriel): Dummy-PDFs, Lagerliste, Gesuchsliste, Admin-Import-Listen. Alles erfunden.
