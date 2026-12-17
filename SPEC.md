# Bionostix Germany B2B-Portal – Spezifikation MVP

Quelle: Spezifikations-Doc vom 06.11.2026. Bei Änderungen zuerst das Doc, dann diese Datei, dann den Code anpassen.

## Ziel
Schlankes Kundenportal unter **Bionostix Germany**. Geprüfte Großhändler und Importeure sehen nach Login aktuelle Herstellerbestände (Charge, Verfall, Menge, Preis) und stellen Anfragen. Erster Testkunde: Sanicura (EU-Großhandel), danach MENA-Importeure (Irak, Liberan). Testphase 4 Wochen.

Erfolg: ≥ 3 Anfragen von Sanicura über das Portal, Anfrage → Proforma < 1 Arbeitstag, Sanicura will weiter nutzen.

## Marktplatz-Modell (Entscheidungen 20.–23.11.2026, ersetzt das Händlermodell)
Das Portal wird ein **Marktplatz**: Verkäufer stellen eigene Angebote ein, der Kaufvertrag entsteht direkt zwischen Käufer und Verkäufer. Bionostix ist nicht Vertragspartei, verdient über **Provision der Verkäufer** und **Abo der Käufer**. Keine Zahlungsabwicklung zwischen Käufer und Verkäufer über das Portal. Sanicura und Bionostix bekommen eigene Verkäufer-Konten. Aufschläge und Kundengruppen entfallen: Der Käufer sieht den Preis des Verkäufers. Oberfläche nur **Englisch**.

### Bereiche
Pharmaceuticals, IVD, Food supplements, Medical products (bis 02.12.2026 „Health products“; Webseite: „Medizinischer Bedarf“ / „Medical Products“).

### Registrierung und Freigabe
- Rollen pro Firma: „I want to buy“ und/oder „I want to sell“; Admin schaltet beides getrennt frei. Verkäufer wählen ihre Bereiche, Admin schaltet je Bereich frei (Nahrungsergänzung und Gesundheitsprodukte ohne besonderen Nachweis).
- Ein Standort je Firma (Firmensitz mit Land; Entscheidung 24.11.2026, mehrere Standorte zu kompliziert). Ansprechpartner mit Vor- und Nachname. Adresse mit Straße, Hausnummer, Adresszusatz, PLZ, Ort, Land. USt-IdNr. nur bei EU-Ländern, dann Pflicht. EUDAMED-Nummer nur für IVD-Verkäufer in der EU (freiwillig). Pflichtfelder mit * gekennzeichnet, Hinweis „* Mandatory“. Kein Hinweis „Firma hat schon Zugang“.
- Nachweise (Upload, Drag & Drop oder Dateiauswahl):
  - Alle: Handelsregisterauszug oder Gewerbeanmeldung, USt-IdNr.
  - Pharma: Verkäufer Großhandels- oder Herstellungserlaubnis (Pflicht), GDP-Zertifikat (freiwillig); Käufer Großhandelserlaubnis bzw. Importlizenz (Pflicht).
  - IVD (Stand 03.12.2026): Verkäufer Häkchen „Händlerpflichten nach Art. 14 IVDR erfüllt“ (Pflicht), ISO 13485 (freiwillig; reine Händler brauchen es nicht). EUDAMED-SRN freiwillig für Käufer und Verkäufer mit IVD (in der EU). Käufer: kein Häkchen, kein zusätzlicher Nachweis (Entscheidung Jan 03.12.2026). Rechtslage: Händler brauchen keine Erlaubnis, kein ISO-Zertifikat, keine Registrierung (weder national noch EUDAMED). Die MPAV-Änderung vom 20.02.2025 hat nur die Sonderregel für Selbsttests auf Krankheitserreger aufgehoben; § 4 MPAV (Produkte nicht für Laien nur an Fachkreise) gilt weiter – unsere Käufer sind Fachhändler/Labore, daher kein eigener Nachweis.
  - IVD-Import (03.12.2026): Bestellt jemand ein IVD-Listing eines Verkäufers außerhalb des EWR mit Lieferland im EWR, ist die EUDAMED-SRN des Importeurs in der Bestellmaske Pflicht (Art. 13, 28 IVDR). Geprüft in `submit_order`; gespeichert an der Bestellung, für den Verkäufer erst nach Vertragsschluss sichtbar; wird in die Firma übernommen, wenn dort noch keine steht. Herkunft = Land der Verkäuferfirma.
  - Nahrungsergänzung: Registrierung als Lebensmittelunternehmen (freiwillig).
  - Gesundheitsprodukte: keine zusätzlichen Nachweise.
  - (Vom Anwalt bzw. der Behörde zu bestätigen.)
- Registrierung auf **einer Seite** (Feedback 23.11.2026): E-Mail, Passwort, Firma, Ansprechpartner, Rollen, Bereiche, Standorte, Nachweise, Zustimmungen; danach nur noch E-Mail bestätigen, dann ist der Antrag eingereicht (auch bei Bestätigung auf einem anderen Gerät). Keine anonyme Firmenbeschreibung für Verkäufer.
- Zustimmung per Häkchen (Stand 03.12.2026): „Terms of use, including the confidentiality and non-circumvention agreement“ (alle; ein Klick speichert beide Zustimmungen) und „Buyer terms, including the subscription“ (nur Käufer, `buyer_terms`). Verkäufer stimmen bei der Registrierung keinen Verkäuferbedingungen zu, sondern nach der Freigabe beim ersten Login (siehe „Rechtstexte“). Gespeichert wird, wer wann welche Fassung angenommen hat; automatische E-Mail mit den vereinbarten Bedingungen als PDF. Neue Fassung → erneute Zustimmung beim nächsten Login.
- Newsletter: eigenes, freiwilliges, nicht vorausgewähltes Häkchen, Double-Opt-in (eigene Bestätigungs-E-Mail), Nachweis mit Zeitpunkt und Text, Abmeldung im Konto; Admin-Export der bestätigten Empfänger. Absatz in der Datenschutzerklärung.
  - Seit 11.12.2026: Die Newsletter-Bestätigungsmail kommt sofort bei der Registrierung (zusammen mit „E-Mail bestätigen“), nicht erst nach der Kontobestätigung. Bestätigen und Abmelden gehen per Link ohne Einloggen (`/newsletter/confirm`, `/newsletter/unsubscribe`). Jeder Newsletter braucht später einen Abmeldelink.
- Nachweis der Zustimmung (11.12.2026): Die Bestätigungsmail nach der Registrierung hat die akzeptierten Texte (Nutzungsbedingungen, bei Käufern die Buyer terms) als PDF im Anhang, mit Version, Name, Firma, E-Mail und Zeitpunkt; ebenso die Mail nach dem Annehmen der Verkäuferbedingungen (mit Provisionssatz). Die Texte jeder Version stehen zusätzlich in der Git-Historie. Bei Änderungen der Texte immer `LEGAL_VERSION` erhöhen.
- Pro Freigabe nur eine Mail (11.12.2026): Mehrfaches Speichern am Tag der ersten Freigabe verschickt keine weiteren Freigabe- oder Kategorie-Mails.
- Nach dem Klick auf „Confirm email address“ ist man nicht eingeloggt, sondern landet auf der Anmeldeseite („Your email address is confirmed. You can now sign in.“) und meldet sich selbst an (Wunsch Jan 11.12.2026).
- Admin gibt nur Kategorien und Standort/Lizenz frei (02.12.2026): Käufer- bzw. Verkäuferzugang ergibt sich daraus (eine Kategorie der Seite freigegeben = Zugang aktiv; alle abgelehnt = abgelehnt; sonst in Prüfung). Eigene Felder „Buyer access“/„Seller access“ gibt es nicht mehr; ganz sperren über „Suspend“. Lizenzfelder heißen „Licence status“ und „Licence valid until“.
- Vor der Freigabe nur „Pending approval“. Banner nach der Freigabe nur bei: Lizenz läuft ab/abgelaufen, fehlender Nachweis für einen Bereich. Kein Hinweis zum Ende des kostenlosen Zeitraums (Käufer hat mit Kreditkarte zugestimmt).

### Angebotsarten („Available for“, je Angebot eine oder beide)
1. **Supply** (zuerst umsetzen): Käufer kauft die Ware und verkauft sie weiter. Keine Aussage, ob das Produkt im Zielland registriert ist. Verbindliche Anfrage.
2. Später: **Registration & supply**: Verkäufer stellt die Unterlagen bereit, damit der Käufer das Produkt in seinem Markt registrieren lassen kann, und beliefert ihn danach. Unverbindliche Anfrage mit anonymem Austausch; Provision dafür separat im Provisionsvertrag.

### Angebote hochladen (Verkäufer)
- Verkäufer laden **ihre eigene, unformatierte Excel/CSV-Liste** hoch. Das Portal ordnet die Spalten automatisch den Portal-Feldern zu und füllt damit direkt die **Eingabemaske im Portal** (eine Zeile je Angebot). Seit 25.11.2026 **ohne eigenen Zuordnungs-Schritt**: oben in der Maske steht, welche Spalte wie gelesen wurde und welche nicht verwendet wurden; „Change column matching“ nur bei Bedarf. Schwer verständliche Felder haben ein Beispiel bzw. eine kurze Erklärung darunter.
- In der Maske sind fehlende oder ungültige Angaben markiert (mit Begründung); der Verkäufer ergänzt sie direkt in der Maske im Browser und bestätigt dann. Danach sind die Angebote sofort im Katalog. **Keine Prüfung durch Bionostix**; der Verkäufer ist für seine Angaben verantwortlich.
- Die Excel-Vorlage („Bionostix-Offer-Upload-Template.xlsx“) ist nur optional zum Herunterladen; sie zeigt die Felder je Bereich.
- Portal-Felder (Pflicht/freiwillig je Bereich wie in der Vorlage): Category, Your item no., Product name, Brand, Active ingredients with strength (mehrere mit „;“), Dosage form (Tablet, Effervescent tablet, Capsule, Powder, Effervescent powder, Solution for injection, Gummies, Lozenge, Drops, Spray, Cream, Other + Freifeld), IVD: Test/parameter, Method, CE marking, IVDR class, Sample type; Medical products: Product type, Size/variant, Material; Units per pack + Unit; National code, EAN; Packaging language; Quantity available; MOQ (Pflicht seit 01.12.2026, 1 = keine Mindestmenge); Price per pack (EUR); Accept price proposals; Expiry (Datum, Monat/Jahr oder „min X months“); Incoterm + Ort; Lead time; Offer valid until; Sell only to buyers based in; Delivery allowed to; Documents available on request (CoA, CPP, FSC, GMP certificate, Registration dossier, Stability data, Declaration of conformity/CE, ISO 13485, Certificate of origin, Other). Keine Charge, keine Kennzeichen Kühlware/Rx/BtM.
- Upload erkennt selbst (ohne KI, Regeln): Bereich aus dem Produktnamen (z. B. Ibuprofen → Arzneimittel, Vitamin C → Nahrungsergänzung) sowie Wirkstoff, Stärke, Darreichungsform und Packungsgröße aus dem Namen; so ergänzte Werte sind als „Suggested – please check“ markiert. Zuordnung und Maske zeigen nur die Felder der freigeschalteten Bereiche; in der Maske je Angebot zuerst nur unklare oder fehlende Felder („Show all fields“ für den Rest). Keine kostenpflichtige KI (Entscheidung 24.11.2026): eingebautes Wörterbuch übersetzt deutsche Produktnamen und Wirkstoffe ins Englische (z. B. Filmtabletten → film-coated tablets, Ascorbinsäure → Ascorbic acid); der Originalname bleibt als „Name on pack“ gespeichert; übersetzte Werte sind als „Suggested – please check“ markiert.
- Wirkstoffe: je Wirkstoff Name, Menge und Einheit getrennt (Einheit aus Liste mg, g, µg, IU, mg/ml, µg/ml, %, mmol, CFU, ml oder frei), mehrere mit „+ Add ingredient“.
- Packaging: Auswahlliste mit Ländern, „Custom“ (Freitext, z. B. „German, English“) ganz oben.
- **Ein Preis pro Angebot** (Entscheidung 01.12.2026, ersetzt die Länderpreise): keine Länderpreise mehr in Maske, Vorlage und Katalog (Tabelle bleibt für später). Je Angebot Häkchen „Accept price proposals from buyers“ (Standard: ja). Mit Haken darf der Käufer in der Anfrage einen niedrigeren Preis vorschlagen; die Anfrage ist dann zu seinem Preis verbindlich, der Verkäufer nimmt an, lehnt ab oder macht einen Gegenvorschlag und sieht dabei das Endbestimmungsland. Liegt der Vorschlag mehr als 15 % unter dem Angebotspreis, erscheint eine rote Warnung (realistische, marktübliche Preise erbeten), die ausdrücklich sagt, dass Absenden trotzdem möglich ist (keine Sperre, Entscheidung 01.12.2026). Ohne Haken „Fixed price“. Unterschiedliche Preise je Zielland über Preisvorschlag/Gegenvorschlag oder ein zweites Angebot mit Einschränkung.
- **Maske in Blöcken** (01.12.2026): Product, Stock, Price, Delivery; zugeklappt „More details (optional)“ (Artikelnummer, PZN, EAN, Dokumente) und „Restrictions (optional)“ mit „Sell only to buyers based in“ und „Delivery allowed to“ (je: No restriction / Only these countries / All countries except + Länderauswahl). „Registered in“ und „MA holder“ (Zulassungsinhaber) entfallen, beides nur je Land sinnvoll; das Verpackungsland zeigt den Markt.
- Der bisherige Test-Katalog (Produkte, Angebote, Testbestellungen) wird gelöscht; neue Beispielangebote werden über die neue Maske angelegt.

### Länder
Je Angebot (Standard je Verkäufer): „Buyers based in“ (Sitz/Standort des Käufers) und „Ship to“ (Liefer- und Endmarkt), jeweils alle / nur / alle außer. Die Datenbank prüft beides; in der Anfrage gibt der Käufer verbindlich das Endbestimmungsland an (vorausgefüllt mit dem Lieferland). Länderlisten bleiben für Käufer unsichtbar; Käufer sehen nur Angebote, die sie kaufen dürfen.

### Katalog
- Karten nach Vorbild Pipelinepharma: Überschrift Wirkstoffe, darunter Form, Stärke, Packungsgröße; Angaben zu Brand, Sprache, Haltbarkeit, Menge, MOQ, Preis für meinen Markt, Lieferbedingung, gültig bis, verfügbare Dokumente, Registered in; anonymer Verkäufer („Seller #12345 · Verified by Bionostix“, Land und Firmenart, typische Antwortzeit ab 3 Anfragen); Knopf „Send request“.
- Filter links (lange Listen mit Suchfeld): Bereich, Suche Produkt/Wirkstoff, Darreichungsform, Sprache der Packung, Restlaufzeit mindestens X Monate, Menge mindestens, Lieferbedingung. Nur Angebote, die in mein Land dürfen.
- Leere Suche: Suchtipps und Knopf zum Gesuch.

### Anfrage und Vertrag (Supply)
1. Käufer sendet zu einem Supply-Angebot eine **verbindliche** Anfrage (Menge, Lieferland, Endbestimmungsland freiwillig mit „Not specified“ als Vorgabe (Entscheidung 01.12.2026), Lieferdeadline, Kommentar) und kreuzt nur die Dokumente an, die er wirklich braucht (Hinweis „Please select only documents you strictly need“); weitere Wünsche als Freitext. Bis zur Annahme kann er zurückziehen.
2. Verkäufer sieht nur einen Steckbrief: „Licence verified by Bionostix, valid until …“, Land, Firmenart, Lieferland, abgeschlossene Geschäfte, sowie den Hinweis, welche Daten er nach der Annahme erhält (Firmenname, Adresse, Lizenzdokumente).
3. Verkäufer: annehmen, ablehnen oder Gegenvorschlag (Menge/Preis; Käufer muss zustimmen). Bei Änderung von Menge oder Preis fragt ein Fenster, ob das Angebot im Katalog mit angepasst werden soll.
4. **Annahme = Vertrag**; Provision wird fällig. Verkäufer erhält die Käuferdaten und -lizenzen mit der Bitte, die Rechnung bzw. Auftragsbestätigung auf diese Adresse auszustellen.
5. Verkäufer lädt Rechnung/Auftragsbestätigung hoch → Käufer erhält sie über das Portal und erfährt damit den Verkäufer.
6. Käufer zahlt direkt an den Verkäufer; Verkäufer meldet „Payment received“.
7. Versand: Verkäufer lädt die angefragten Dokumente, Rechnung, Lieferschein, Sendungsnummer hoch → „Shipped“ → „Completed“.
Niemand kann eigene Angebote anfragen. Kommunikation über das Portal.
**Später (Entscheidung 01.12.2026):** Freitext des Käufers (Kommentar an den Verkäufer) könnte den Firmennamen verraten und so die Anonymität umgehen. Weil das nicht automatisch prüfbar ist, soll Bionostix solche Texte zu Beginn als Admin freigeben, bevor der Verkäufer sie sieht. Noch nicht umgesetzt; erst die Zielversion zeigen. Bis dahin kein Hinweis zum Firmennamen im Kommentarfeld (Entscheidung Jan 01.12.2026).

**Umsetzung (25.11.2026):** Katalog „Product offering“ mit Filtern (Suche, Bereich, Form, Packung, Restlaufzeit, Menge, Lieferbedingung) und Karten; „Send request“ öffnet das Anfrageformular (Menge innerhalb MOQ/Bestand, Lieferland, Endbestimmungsland, spätestes Lieferdatum, Dokumente aus der Liste des Verkäufers, Kommentar, Häkchen „binding“). Käufer: „My orders“; Verkäufer: „Incoming orders“ (Annehmen, Gegenvorschlag mit Häkchen „Angebot im Katalog anpassen“, Ablehnen mit Grund; danach „Payment received“, „Shipped“ mit Sendungsnummer, „Completed“). Bei Annahme sinkt die verfügbare Menge im Angebot. Dokumente erst nach Annahme; Rechnung oder Auftragsbestätigung des Verkäufers zeigt dem Käufer Name und Adresse des Verkäufers. Admin-Reiter „Orders“ mit Provision je Bestellung und Monatsübersicht je Verkäufer. E-Mails an die Gegenseite ohne deren Adresse preiszugeben (serverseitig, braucht `SUPABASE_SERVICE_ROLE_KEY` in Netlify). Startseite „Overview“: To-dos (Gegenvorschlag beantworten, Anfrage beantworten, Rechnung hochladen, vorbereitete Gesuche/Angebote, abgelaufene Angebote) und Übersicht Kaufen/Verkaufen.

### Provision
Standardsatz in der Provisionsvereinbarung; abweichender Satz je Verkäufer (eigener Vertrag), optional je Bereich; der gültige Satz wird bei Annahme in der Bestellung gespeichert. Fällig **bei Annahme** (Zahlungsmoral des Käufers ist nicht Sache von Bionostix). Der Satz steht in der Provisionsvereinbarung bei der Registrierung, wird danach im Portal nicht aktiv angezeigt; Admin-Übersicht fälliger Provisionen je Verkäufer und Monat. Käufer sehen nirgends eine Provision.

### Empfehlungsprogramm „Refer a partner“ (Entscheidung Jan 17.12.2026)
- Jede freigegebene Firma hat einen persönlichen Code (8 Zeichen, zufällig) und Link `/signup?ref=CODE`. Seite `/portal/refer` (Benutzermenü „Refer a partner“, Hinweis auf der Startseite): Überschrift „Refer a business partner and earn up to €5,000*“, Sternchen: „Reward depends on the value of the referred company’s first completed transaction. See Referral terms.“ Die Staffel steht nur in den Referral terms (`/referral-terms`, Entwurf für den Anwalt).
- Teilen: Link kopieren, WhatsApp, E-Mail (eigenes Mailprogramm), LinkedIn; fertiger englischer Text.
- Registrierung: Der Code aus dem Link wird 30 Tage im Browser gemerkt und ist im Feld „Referral code (optional)“ vorausgefüllt; der Empfänger sieht „You were invited by [Firma]“. Gespeichert wird der Werber bei der Firma, solange sie noch in Prüfung ist (`claim_my_referral`). Admin-Mail „New access request“ nennt den Werber. Vergessener Code: Admin trägt ihn auf der Firmenseite nach.
- Prämie einmalig je geworbener Firma für ihr erstes abgeschlossenes Geschäft (als Käufer oder Verkäufer, angenommene Anfrage), nach Nettowert: ab 1.000 € 20 €, ab 10.000 € 200 €, ab 25.000 € 500 €, ab 50.000 € 1.000 €, ab 100.000 € 2.000 €, ab 250.000 € 5.000 € (netto, zzgl. USt wo sie anfällt; Staffel in `REFERRAL_TIERS` und `referral_reward_for`). Erstes Geschäft innerhalb von 12 Monaten nach Freigabe (prüft der Admin). Keine Prämie für eigene Firmengruppe oder Scheingeschäfte.
- Fällig, sobald die Provision für dieses Geschäft bei Bionostix eingegangen ist (steht nur in den Referral terms). Ablauf im Admin-Bereich „Referrals“: „Commission received“ → Mail an den Werber (Prämie bereit, ggf. Bankdaten eintragen) → „Issue credit note“ (Gutschrift `TTMMJJJJ-Gn`, PDF per Mail und zum Download) → Überweisung oder Verrechnung mit der Provision (nur Verkäufer) → „Mark as paid out“.
- Der Werber sieht nur den Status seiner geworbenen Firmen, den Betrag erst, wenn die Prämie bereit ist; nie den Bestellwert (auch nicht auf der Gutschrift).
- Umsatzsteuer auf der Gutschrift: Werber in Deutschland 19 %, sonst Reverse Charge (§ 13b UStG). Vor der ersten Auszahlung vom Steuerberater bestätigen lassen. Steuernummer von Bionostix als Umgebungsvariable `BIONOSTIX_TAX_NUMBER` in Netlify (nicht im Repository).
- Bankdaten für Auszahlungen gibt der Werber selbst unter „Refer a partner“ ein (`save_payout_details`); angezeigt werden nur die letzten 4 Stellen der IBAN. Muss in die Datenschutzerklärung (Anwalt).

### Abo für Käufer
9,99 € netto pro Monat (Entscheidung 23.11.2026), die ersten 3 Monate kostenlos, automatische Verlängerung. Laufzeit (Entscheidung 02.12.2026, von Jan bestätigt, ersetzt „zum Monatsende“): jeweils 30 Tage ab Abschluss, kündbar zum Ende des laufenden 30-Tage-Zeitraums (auch im kostenlosen Zeitraum); nach dem kostenlosen Zeitraum wird ohne Kündigung automatisch abgebucht, ohne gesonderten Hinweis. Verkäufer zahlen kein Abo; Firmen, die auch kaufen, brauchen es. Keine Zahlung per Überweisung (Entscheidung 23.11.2026).
- **Start ohne Karte** (Entscheidung 25.11.2026): Das Portal geht zuerst ohne Kartenabfrage live; Karte, Abo und Rechnungen kommen mit Etappe 3. Bestehende Käufer werden dann beim nächsten Login einmalig nach der Karte gefragt, bevor die erste Abbuchung fällig ist.
- **Kreditkarte bei der Anmeldung, für alle Käufer** (Entscheidung 25.11.2026, ab Etappe 3): Am Ende der Registrierung hinterlegt jeder Käufer seine Karte (Prüfzahlung 0,00 €). Grund: Bereiche wie Nahrungsergänzung werden oft sofort freigegeben, andere erst nach Prüfung; der Käufer soll ohne weiteren Bezahlschritt loslegen. Die 3 Gratismonate beginnen mit der ersten Freigabe eines Bereichs. Abgelehnte Firmen: nie Abbuchung, Karte wird gelöscht.
- **Zahlungsanbieter: Mollie** (Entscheidung 25.11.2026; günstiger als Stripe, EU-Anbieter). Mollie belastet nur die Karte; Abo-Logik, Rechnungen und Sperre liegen im Portal.
- **Nicht bezahlt** (Entscheidung 25.11.2026): Schlägt die Abbuchung nach mehreren Versuchen fehl, wird der **Zugang gesperrt, die Zahlungspflicht bleibt**: Abo läuft weiter, Rechnungen bleiben offen, jeden Monat kommt eine neue dazu. Nach neuer Karte werden die offenen Beträge abgebucht und der Zugang ist sofort wieder frei. Kündigung nur regulär zum Ende des laufenden 30-Tage-Zeitraums; offene Rechnungen bleiben fällig. Admin-Liste „Unpaid subscriptions“. Muss in die Abo-Bedingungen (Anwalt).
- In „My account“: „Update card“ und „Cancel subscription“.

### Rechnungsmodul im Portal (Entscheidung 25.11.2026, Etappe 3)
Bisher Rechnungen per Word-Vorlage als PDF. Künftig erstellt das Portal alle Rechnungen selbst als PDF: **Abo-Rechnungen** (monatlich, Abbuchung per Karte über Mollie) und **Provisionsrechnungen** an Verkäufer (automatisch bei Annahme einer Anfrage, **Zahlung per Überweisung binnen 14 Tagen**). Fortlaufende Rechnungsnummern, Steuer je Fall (19 % für deutsche Firmen, Reverse Charge für EU-Firmen mit USt-IdNr., nicht steuerbar außerhalb der EU), nach Erstellung nicht änderbar, Storno per Stornorechnung, 10 Jahre gespeichert. Admin: Liste aller Rechnungen (offen/bezahlt, „bezahlt“ von Hand setzen), Monatsexport (Excel + PDFs) für den Steuerberater. Muster-Abo- und Muster-Provisionsrechnung vorher vom Steuerberater absegnen lassen.
- **Versand (Entscheidung Jan 17.12.2026):** Abo-Rechnungen werden nicht per E-Mail verschickt, sie liegen nur im Kundenkonto zum Download (kein Hinweis auf die Abbuchung). Provisionsrechnungen gehen automatisch als PDF per E-Mail an den Verkäufer, weil er sie aktiv überweisen muss; zusätzlich liegen sie im Kundenkonto. Text der Mail von Jan am 17.12.2026 freigegeben (Bestellung, Rechnungsdaten, Bankverbindung, Verwendungszweck = Rechnungsnummer, Hinweis auf My account → Invoices, Rechnung als PDF im Anhang).
- **Rechnungsnummern (Vorgabe Jan 17.12.2026):** Format der Word-Rechnungen mit Kennzeichen P für Portal: `TTMMJJJJ-Pn` (Rechnungsdatum + laufende Nummer des Tages, z. B. `15022027-P1`), damit es keine doppelten Nummern mit Gabriels Word-Rechnungen (`09102025-1`) gibt (Entscheidung Jan 17.12.2026). Pflichtangaben auf der Rechnung: Steuernummer und USt-IdNr. (DE366214266, bei Reverse Charge auch die USt-IdNr. des Kunden). IBAN, BIC und Steuernummer nicht ins öffentliche Repository, sondern als Umgebungsvariablen in Netlify.

- **Umgesetzt 17.12.2026 (Provisionsrechnungen):** Bei Annahme einer Bestellung legt die Datenbank die Provisionsrechnung an (`TTMMJJJJ-Pn`, fällig in 14 Tagen, Daten als Schnappschuss). USt: Verkäufer in Deutschland 19 %; EU-Verkäufer mit USt-IdNr. Reverse Charge; EU-Verkäufer ohne USt-IdNr. 19 %; außerhalb der EU nicht steuerbar. Die Mail mit PDF geht an alle Nutzer der Verkäuferfirma. Kunden: „My company → Invoices“ (Rechnungen und Gutschriften, PDF-Download). Admin: Reiter „Invoices“ (Monat wählen, bezahlt/offen, überfällig, erneut senden, Storno per Stornorechnung, Excel-Export mit Rechnungen und Gutschriften für den Steuerberater, angenommene Bestellungen ohne Rechnung nachträglich abrechnen). Bankdaten und Steuernummer als Netlify-Variablen `BIONOSTIX_IBAN`, `BIONOSTIX_BIC`, `BIONOSTIX_BANK_NAME`, `BIONOSTIX_ACCOUNT_HOLDER`, `BIONOSTIX_TAX_NUMBER`. Noch offen: Abo-Rechnungen (mit Mollie), Verrechnung von Prämien-Gutschriften mit der Provision automatisch (bisher von Hand), ZIP-Download aller PDFs.

### Admin-Hilfe und Product requests (Feedback 24.11.2026)
- **Import stock for seller:** Admin lädt die Liste eines Verkäufers für ihn hoch (gleiche Maske); die Angebote landen beim Verkäufer als Entwurf („Prepared – not published“), er bekommt eine E-Mail, prüft und veröffentlicht sie selbst. Umgesetzt.
- **Admin-Reiter:** Orders · Product requests · Companies · Product offering (alle Angebote aller Verkäufer) · Import stock for seller · Import product requests for buyer (Etappe 2) · Activity. „Customer groups“ entfällt. Käufer-Menü: Product offering, My orders, Product requests. (Kaufanfragen und Bestellungen laufen unter „Orders“; der Status zeigt, ob angefragt oder angenommen.)
- **Product requests als Liste (Etappe 2):** Käufer können ihre Gesuche auch als eigene, unformatierte Excel-Liste hochladen (gleiches Prinzip wie beim Verkäufer: Spalten erkennen, Maske, Fehlendes markieren). Analog zu „Import stock for seller“ kann der Admin eine Gesuchsliste für einen Käufer hochladen; sie landet beim Käufer zur Bestätigung.
- **Matches zu Product requests (Etappe 2):** Zu jedem Gesuch schlägt das Portal passende Angebote vor:
  - **Exact match:** gleicher Wirkstoff bzw. gleiche Wirkstoffe mit gleicher Stärke und Darreichungsform (bei IVD: gleicher Test und Methode; bei Gesundheitsprodukten: gleiche Produktart und Größe).
  - **Similar:** gleicher Wirkstoff, aber andere Packungsgröße, andere Stärke/Konzentration oder andere Darreichungsform.
  - Nur Angebote, die der Käufer kaufen darf (Länderregeln); Verkäufer bleiben anonym. Neue passende Angebote später auch per E-Mail-Hinweis.
- **Bestellbedingungen je Gesuch (Entscheidung 25.11.2026, nur Auswahllisten):** Order type (One-time order / Annual quantity with partial deliveries); bei Einmalbestellung Menge, spätestes Lieferdatum und „Partial deliveries allowed“ (Yes/No); bei Jahresmenge Jahresmenge, Lieferrhythmus (Monthly / Every 2 months / Quarterly / Twice a year / On call) und erste Lieferung bis; „Registration in the destination country planned?“ (Yes/No, durch Käufer oder Verkäufer); „Required documents“ zum Ankreuzen (gleiche Liste wie bei Angeboten). Ob ein Angebot schon im Zielland registriert ist, wird nicht angezeigt.

### My company, Startseite, Kopfzeile (Entscheidungen 02.12.2026, Vorbild: übersichtliches Kundenportal eines Händlers)
- **Firmennummer** (02.12.2026): jede Firma (Käufer und Verkäufer) hat eine Nummer im Format „#12345“, ohne Kürzel S/B (bestehende Verkäufer behalten ihre Ziffern). Käufer sehen sie bei Verkäufern als anonyme Verkäufernummer; Verkäufer sehen die Nummer des Käufers nicht (vor der Annahme nur das Land). Admin sieht und sucht alle Nummern.
- **Dokumente in der Anfrage** (02.12.2026): Der Käufer kann beim Senden einer Anfrage alle Dokumentarten anhaken; die vom Verkäufer im Angebot genannten sind als „available“ markiert, die anderen als „seller to confirm“. Der Verkäufer sieht die gewünschten Dokumente vor der Annahme hervorgehoben und lehnt ab oder macht einen Gegenvorschlag, wenn er sie nicht liefern kann. In der Angebotsmaske steht „Documents available on request“ als eigener Block (nicht mehr zugeklappt).
- **My company** (`/portal/company`) mit Reitern Overview (Firmendaten, Bereiche, Firmennummer, Kunde seit) · Address (Kunde ändert die Adresse selbst; das Land nur über Bionostix) · Licences (Status, gültig bis, alle hochgeladenen Dateien inkl. Anmeldung mit Bezeichnung zum Öffnen, neue Lizenz hochladen → Mail an Admin, Admin trägt neues Datum ein) · Users (Liste der Kollegen; Einladen kommt später).
- **Ansprechpartner** „Your contact at Bionostix“ (Name, E-Mail, Telefon): Standard für alle in Admin → Companies, je Firma überschreibbar. Steht auf der Startseite und in My company.
- **Startseite:** „Hello [Vorname]“, Kacheln zu den Bereichen (ohne „My company“, das steht im Benutzermenü) (hervorgehoben: Send a product request bzw. Add an offer), Zahlenkacheln, To-dos, offene Bestellungen.
- **Kopfzeile:** Benutzermenü (Initialen; Name, E-Mail, Firma, My company, Sign out); kein zusätzlicher Hauptknopf (Feedback 02.12.2026). „My offers“ und „Incoming orders“ als Reiter unter einem Menüpunkt.
- Einheitliche leere Seiten mit Symbol, Satz und Knopf.
- Später: Rechnungen mit Filter und „Download all (ZIP)“ (Etappe 3), Kollegen einladen.

### Menü
„For buyers“: Catalog, My requests (Suche, Statusfilter, Archived), Sourcing requests. „For sellers“: My offers (+ Add offers), Incoming requests, Commissions. Wer nur kauft, sieht nur „For buyers“.

### Allgemein
Alle Uploads per Drag & Drop oder Dateiauswahl.
E-Mails des Portals (Entscheidung 25.11.2026): Versand wie beim Kontaktformular der Website über das IONOS-Postfach info@bionostix-germany.de (SMTP, kein Resend), Absendername „Bionostix Germany Partner Portal“, Antworten an info@. Später ggf. eigenes Postfach portal@. Auch Supabase (Anmelde-Bestätigung, Passwort zurücksetzen) verschickt über dieses Postfach (Custom SMTP).

### Etappen Marktplatz
1. Registrierung mit Rollen, Bereichen, Standorten und Nachweisen; Verkäufer-Freigabe; Upload mit Prüfansicht.
2. Katalog neu, Anfrage → Annahme mit Anonymisierung, Offenlegung nach Annahme, Provisionsübersicht.
3. Dokumente je Schritt, Zahlung/Versand melden, Erinnerungen; Abo mit Karte bei der Anmeldung (Mollie) und Rechnungsmodul (Abo- und Provisionsrechnungen); Newsletter-Double-Opt-in.
Jede Etappe zuerst als Vorschau (Pull Request), Freigabe durch die Inhaber.

### To-dos für Gabriel (Stand 25.11.2026; Jan fragt danach)
- Provision: entschieden am 02.12.2026 (Variante B, siehe „Provision individuell“). Mit jedem Verkäufer vor der Freigabe den Satz besprechen.
- **Registrierung: Nachweise und Anforderungen je Rolle und Bereich festlegen** (welche Dokumente Pflicht/freiwillig sind, Bezeichnungen). Die Liste der eingereichten Dokumente auf der Seite „Application is being reviewed“ bleibt; ein Nachreichen dort gibt es nicht mehr.
- **Dokumente je Angebot** („Documents available on request“): Excel „Bionostix-Dokumente-je-Bereich.xlsx“ durchgehen (x je Bereich), danach zeigt das Portal je Bereich nur die passenden.
- Screenshot-PDF Etappe 1 durchsehen und Änderungswünsche sammeln.
- IVD bei der Anmeldung: geklärt 03.12.2026 (siehe Nachweise IVD). Offen für den Anwalt: Sprache der Gebrauchsanweisung bei Profi-IVD, Medizinprodukteberater (§ 83 MPDG).
- Erledigt 25.11.2026: Netlify `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_USER`, `SMTP_PASS` eingetragen, `EMAIL_FROM` gelöscht; Supabase Custom SMTP mit info@ eingerichtet. E-Mail-Versand noch testen.
- **Testen** nach der Übergabe-Seite (Testanleitung), Testfirmen mit „TEST“ im Namen; danach Testdaten löschen lassen.
- **Mollie-Konto** für Bionostix Germany anlegen (für Etappe 3); Test-Schlüssel dann selbst in Netlify eintragen (Claude sagt, wo).
- Portal-Reserveprojekt bei Vercel löschen; danach in Supabase (Authentication → URL Configuration) die Redirect URL `https://bionostix-portal.vercel.app/**` entfernen.

### Vom Anwalt zu klären
Nutzungsbedingungen inkl. Vertraulichkeit/Nichtumgehung als Teil davon (Vertragsschluss, Bindung der Anfrage, Gegenangebot = neues verbindliches Angebot des Verkäufers, Vertrag erst mit Bestätigung des Käufers, verbindliches Angebot für ein Gesuch mit direkter Bestätigung, Nichtumgehung mit Vertragsstrafe 10.000 € je umgangenem Geschäft plus höherer Schaden unter Anrechnung (Wunsch Jan 03.12.2026, bleibt so), Haftung für Endbestimmungsland, anwendbares Recht/Gerichtsstand), Verkäuferbedingungen mit Provision, eigenes Häkchen (Vorlage: Jans Commission-, Non-Circumvention-, Non-Disclosure-Vertrag, nicht im Repository; prüfen, ob Nichtumgehung, Vertragsstrafe und Provision so in AGB wirksam sind; Höhe der Provision nicht in den Bedingungen; Nutzungsbedingungen erwähnen die Provision nicht, Verkäuferbedingungen nicht öffentlich verlinkt, Wunsch Jan 03.12.2026), Abo-Bedingungen für Käufer (Monatsgebühr, Gratiszeit, Laufzeit 30 Tage ab Abschluss, Kündigung, Sperre bei Nichtzahlung), Datenschutz (Weitergabe der Käuferdaten nach Annahme, Newsletter), Nachweisliste je Bereich. § 52c-AMG-Registrierung ist beantragt.

---
**Bisheriges Händlermodell (gilt bis zur Umstellung, wird durch den Marktplatz abgelöst):**

- **Pop-up (Entscheidung Jan 17.12.2026):** Freigegebene Käufer sehen nach dem Login bis zu dreimal ein Pop-up „Refer a business partner and earn up to €5,000*“ mit Button „Refer a partner“ und „Not now“; nicht beim ersten Login nach der Freischaltung als Käufer, sondern beim zweiten, dritten und vierten. Klickt der Nutzer auf „Refer a partner“, kommt es nicht mehr (`referral_popup_on_login`, `referral_popup_done`).

## Umfang MVP
- Zugang beantragen (Konto + Firmendaten + Upload Großhandelserlaubnis/Importlizenz), Freigabe durch Admin
- Login nur für freigegebene Kunden; nicht freigegebene sehen „pending approval“
- Startseite nach dem Login (Overview, /portal): To-dos (Änderungen annehmen, Anzahlung fällig/überfällig, Lizenz läuft ab), offene Bestellungen, Empfehlungen (früher bestellte Produkte, die wieder verfügbar sind; sonst neueste Angebote). Katalog unter /portal/catalog, „My orders“ unter /portal/requests.
- Katalog (Spalten): Produkt (Stärke, Form, PZN), Wirkstoff, Packungsgröße, Hersteller, Verkäufer, Verfall, Preis/Packung, Verfügbar, MOQ, Incoterm (mit Stand der Bestandsabfrage). Charge nicht im Katalog, nur in Bestellung/Anfrage. COA-Wunsch schreibt der Kunde in den Kommentar der Bestellanfrage.
- Bestandspflege per Excel/CSV-Import mit Spaltenzuordnung und Vorschau
- Einkaufspreis + Aufschlag → Verkaufspreis automatisch (nur Admin sieht EK und Marge)
- Kundengruppen mit eigenem Standardaufschlag (z.B. EU Wholesale, Export MENA)
- Bestellanfrage über Warenkorb (verbindlich, siehe Bestellablauf), mit Lieferland (Auswahlliste), Lieferdeadline (Pflicht) und optionalem Mindest-MHD je Zeile ohne angegebenes MHD; Statusverlauf mit Datum und Uhrzeit, Dokumente (Proforma etc.) pro Anfrage
- E-Mails: neue Anfrage → Admins; Statusänderung → Kunde

## Ausrichtung (18.11.2026)
Bisherige Deals scheiterten an Preis, fehlender Bereitschaft der Hersteller und bestehenden Distributionsverträgen in den Zielmärkten. Schwerpunkt deshalb: EU-Überbestände und Kurzläufer, Ware für Märkte ohne Distributor, Beschaffung auf Anfrage. Dafür:
- **Märkte je Angebot** (`offers.market_mode` = all | only | except, `offers.market_countries`): Käufer aus ausgeschlossenen Ländern (Firmenland) sehen das Angebot nicht; Bestellungen mit ausgeschlossenem Lieferland lehnt die Datenbank ab. Schützt die Distributoren der Hersteller. Die Länderliste bleibt intern.
- **Angebot gültig bis** (`offers.valid_until`): danach unsichtbar und nicht bestellbar. Kunde sieht „Offer until …“, auch im Excel-Export.
- Katalogfilter „Short-dated only“ (Verfall < 12 Monate).
- **Upload-Listen (11.12.2026):** Excel mit mehreren Tabs: alle Tabs mit Liste werden gelesen (gleich benannte Spalten zusammengelegt, Deckblätter/versteckte Tabs übersprungen); wiederholte Kopfzeilen sind keine Produkte. Vollständige Zeilen kann man sofort abschicken bzw. veröffentlichen; unvollständige werden pro Firma aufgehoben („Save all and continue later“) und über „Continue“ auf Product search bzw. My listings weiter bearbeitet. Nichts wird ohne Klick veröffentlicht.
- **Sourcing-Anfragen („Gesuche“)** unter /portal/sourcing: Produkt, Details oder ganze Liste/Ausschreibung, Menge, Zielpreis, Termin, Lieferland. Status (11.12.2026): Published (sofort sichtbar für freigegebene Verkäufer der Kategorie, anonym; intern open) → Searching (Bionostix fragt zusätzlich Hersteller an) → Offer available → Closed. Keine Freigabe durch Bionostix nötig; „Closed“ durch den Admin sperrt ein unpassendes Gesuch. Passende Listings (exakt/ähnlich) stehen sofort unter dem Gesuch. Gesuche nur in den für den Käufer freigegebenen Kategorien (Datenbank prüft, 11.12.2026). Admin (/admin/sourcing) antwortet mit Nachricht an den Kunden, interne Notiz nur für Admins, E-Mail an den Kunden optional. Nicht verbindlich. Link aus dem Katalog („Can't find a product?“).

Nicht im MVP: Proforma-PDF-Erzeugung, kundenindividuelle Preise/Sichtbarkeit, Zahlungen/Rechnungen, Herstellerzugang, weitere Sprachen, Tender.

UI-Sprache: **Englisch**. Währung: **EUR**.

## Rollen
- **admin** (Gabriel, Jan): alles.
- **customer**: sieht nur Katalog mit Verkaufspreisen seiner Kundengruppe, eigene Firma, eigene Anfragen und Dokumente. Nie Einkaufspreise, Margen, interne Notizen.
- Mehrere Logins pro Firma möglich (Admin ordnet zu).

## Freigabeprozess
1. Interessent registriert sich (E-Mail + Passwort), bestätigt E-Mail.
2. Füllt Firmendaten aus: Firma, Land, Adresse, Ansprechpartner, Telefon (Pflicht, internationales Format mit +Ländervorwahl), Kundentyp (EU wholesaler / importer).
3. Lädt Nachweis hoch (Großhandelserlaubnis bzw. Importlizenz, optional GDP-Zertifikat).
4. Admin prüft (EU: EudraGMDP, MENA manuell), setzt Kundengruppe, Prüfdatum, Ablaufdatum Nachweis → approved.
5. Erinnerung 30 Tage vor Ablauf; abgelaufener Nachweis blockiert neue Anfragen.

### Product requests für Verkäufer sichtbar (Entscheidung 02.12.2026)
- Jeder freigegebene Verkäufer sieht unter „Product requests“ (Reiter „Requests from buyers“) alle offenen Gesuche anderer Firmen in den Kategorien, in denen er als Verkäufer freigegeben ist. Gilt für alle Gesuche, auch bestehende; der Käufer kann es nicht ausschalten.
- Käufer bleibt anonym (kein Firmenname, keine Person). Sichtbar: Produkt, Menge, Zielpreis, Lieferland, Sitzland des Käufers, Termin, Bedingungen, Notiz. Nie sichtbar: Antwort von Bionostix, interne Notiz. Hinweis am Notizfeld: keine Firmen- oder Kontaktdaten eintragen.
- „Create a listing for this“ öffnet das Angebotsformular vorausgefüllt mit dem Produkt (Details siehe „Angebot für ein Gesuch“).
- Datenbank: `get_market_product_requests`.
- E-Mail an den Käufer bei neuem Treffer: Speichert ein Verkäufer Angebote, prüft `claim_new_request_matches`, welche offenen Gesuche anderer Firmen neu passen (genau oder ähnlich, nur wenn der Käufer das Angebot sehen darf). Jede Kombination Gesuch/Angebot wird nur einmal gemeldet (`request_match_notices`). Eine E-Mail je Käuferfirma, ohne Verkäufernamen, mit Link zu Product requests. Die Adressen schlägt der Server mit dem Service-Role-Key nach; der Verkäufer erfährt nichts über den Käufer.
- Startseite in zwei Spalten: links „Product search“ (Knopf „+ Add a search request“, darunter Gesuche von Käufern und eigene Gesuche), rechts „Product listings“ (Knopf „+ Add a listing“, darunter Product listings und eigene Angebote).

### Bezeichnungen (Entscheidung 02.12.2026)
Überall im Portal und in den E-Mails: „Product search“ (Bereich) mit „search requests“ (einzelne Gesuche, „+ Add a search request“, „My search requests“, „Search requests from buyers“) statt „Product requests“; „Product listings“ / „listings“ („My listings“, „+ Add a listing“, „Create a listing for this“) statt „Product offering“ / „offers“. „Counter-offer“ bei Bestellungen bleibt.

### Angebot für ein Gesuch (Entscheidung 02.12.2026)
- Der Verkäufer legt über „Create a listing for this“ ein Angebot für ein bestimmtes Gesuch an. Es ist mit dem Gesuch verknüpft (nur beim Anlegen, solange das Gesuch offen ist).
- Häkchen „Also show this listing to all buyers“ (vorausgewählt): angehakt sehen es alle Käufer unter Product listings, sonst nur der Käufer des Gesuchs.
- Der Käufer des Gesuchs bekommt eine E-Mail („made for your search request – you can confirm the order directly“) und sieht es als genauen Treffer, markiert mit „Made for your search request“.
- Nur dieser Käufer kann direkt bestätigen („Confirm order“): Menge zwischen Mindestmenge und verfügbarer Menge, zum angegebenen Preis. Der Vertrag ist sofort geschlossen (Status Accepted, Provision wird festgehalten, beide Seiten sehen sich wie nach einer Annahme; E-Mails wie bei Annahme). Schlägt der Käufer einen niedrigeren Preis vor oder fordert Dokumente, die der Verkäufer nicht angibt, geht es den normalen Weg als Anfrage.
- Rechtlich: Das Angebot ist für diesen Käufer bis „Listing valid until“ verbindlich (Nutzungsbedingungen, Punkt „Exception“; vom Anwalt zu prüfen). Andere Käufer bestellen ein öffentliches Angebot wie gewohnt per Anfrage.
- Datenbank: `listings.for_request_id`, `listings.public`; Prüfung in `save_listings`, `listing_visible_to`, `submit_order`.

### Provision individuell (Entscheidung 02.12.2026, Variante B)
- Registrierung: kein Satz und kein Häkchen für Verkäuferbedingungen; Hinweis, dass die Verkäuferbedingungen nach der Prüfung vereinbart und beim ersten Login angenommen werden (seit 03.12.2026).
- Bionostix spricht mit dem Verkäufer und trägt den vereinbarten Satz bei der Freigabe ein (Pflicht, sonst keine Freigabe als Verkäufer). Die Freigabe-E-Mail nennt den Satz.
- Beim ersten Login sieht der Verkäufer „Please accept the seller terms“ (Start- und Verkäuferseite): Häkchen „I accept the seller terms … and confirm the commission … X %“ und Knopf. Erst danach kann er Listings veröffentlichen (`accept_seller_terms`, Prüfung in `save_listings`). Gespeichert als Zustimmungen (`consents`, Arten `commission` = Verkäuferbedingungen mit Fassung, `commission_rate` = Satz). `confirm_my_commission` ist seit 03.12.2026 für Kunden gesperrt.

### Verkaufsbedingungen je Angebot (Entscheidung 03.12.2026)
- Im Angebot ein aufgeklappter Block „Sales terms (optional)“: Payment terms (Liste: 100 % prepayment, 50/50, 30/70, Net 14/30/60 days, Letter of credit, Cash against documents, Other + Text), Partial deliveries allowed (Yes/No), Claims for defects (Monate, 1–60), Other sales terms (Freitext, max. 1000 Zeichen, ohne Firmennamen/Kontaktdaten). Auch als Spalten in der Excel-Vorlage.
- Leere Felder = **Standard-Verkaufsbedingungen** (Anhang der Terms of use): 100 % Vorkasse binnen 7 Tagen nach Rechnung, Lieferung in der angegebenen Lieferzeit (sonst 14 Tage) ab Zahlungseingang, Teillieferungen nur mit Zustimmung des Käufers, Eigentumsvorbehalt (verlängert), Rügepflicht 5 Werktage, Mängelansprüche 12 Monate, Haftungsbegrenzung, höhere Gewalt (Rücktritt nach 60 Tagen), deutsches Recht ohne CISG, Gerichtsstand am Sitz des Beklagten.
- Käufer sehen die Bedingungen auf der Anfrageseite und in der Bestellung (gespeichert mit dem Angebot zum Zeitpunkt der Anfrage). Andere Zahlungsbedingungen schlägt der Käufer im Kommentar vor; sie gelten nur, wenn der Verkäufer annimmt.

### Rechtstexte (gültig seit 03.12.2026, ohne Anwaltsprüfung, Entscheidung Jan; Fassung `2026-12-03`)
- **Privacy policy** (`/privacy`, eigene Datenschutzerklärung des Portals; die Website hat ihre eigene): Netlify, Supabase (Frankfurt), IONOS, Mollie, nur Login-Cookie, Aktivitätsprotokoll 12 Monate, abgelehnte Bewerber werden 6 Monate nach der Absage automatisch gelöscht (`companies.rejected_at`, `src/lib/purge-rejected.ts`, läuft im Hintergrund beim Öffnen des Adminbereichs; nicht bei Firmen mit Bestellungen oder Admin-Konten).
- **Terms of use** (`/terms`, alle, bei der Registrierung): Plattformregeln, Vertragsschluss inkl. Gegenangebot, Anonymität, Inhaltsregeln und Maßnahmen (DSA Art. 14/16/17), Pflichten, Sanktionen, Gebühren nur allgemein („weitere Gebühren gesondert und vertraulich“), Vertraulichkeit, Nichtumgehung mit 10.000 € je umgangenem Vertrag, Haftung, Kündigung, Änderungen, Recht/Gerichtsstand.
- **Buyer terms** (`/buyer-terms`, Käufer, bei der Registrierung; `/subscription-terms` leitet dorthin): Käuferpflichten (Erlaubnisse, Fachkreise-Zusicherung für Medizinprodukte/IVD durch Absenden der Anfrage statt Häkchen, Importeurpflichten/EUDAMED, Lieferland/Endbestimmung, § 377 HGB) und Abo.
- **Seller terms** (`/commission-agreement`, nicht öffentlich verlinkt, nicht indexiert): Abschluss nach Freigabe beim ersten Login zusammen mit dem individuellen Satz; Pflichten, Kundenprüfung, Provision inkl. Folgegeschäfte 24 Monate, Rechnung, Prüfung, Satzänderung, Kündigung 30 Tage.
- Fassung: `LEGAL_VERSION` in `src/lib/legal.ts`.
- Entscheidungen Jan 03.12.2026: Vertragsstrafe bleibt fest 10.000 € je Verstoß (Risiko der AGB-Kontrolle bekannt); Gerichtsstand Stuttgart; Betreiber vorerst Einzelunternehmen Gabriel Barakat; Provision bleibt voll geschuldet, auch wenn der Käufer nicht zahlt, storniert oder die Menge reduziert wird (Verkäufer setzt seine Ansprüche selbst durch); keine Erinnerungs-E-Mail vor Ende der Gratiszeit; Fragen zu IVD-Gebrauchsanweisung, Medizinprodukteberater und § 52c AMG nicht weiter verfolgen.
- Ändert Bionostix später den Satz, bekommt der Verkäufer eine E-Mail und muss neu bestätigen; bestehende Angebote bleiben aktiv.
- Der Wert „Guide value for seller commission“ im Adminbereich ist nur ein Richtwert.

### E-Mails (Stand 02.12.2026)
Jede E-Mail enthält einen Link direkt zur passenden Seite; wer nicht angemeldet ist, landet nach dem Login auf dieser Seite. Käufer und Verkäufer werden in E-Mails an die Gegenseite nie genannt (bis zur Annahme bzw. Rechnung).
- Registrierung: Bionostix (neuer Antrag), Antragsteller (Kopie der Zustimmungen, ggf. Newsletter-Bestätigung).
- Freigabe: Firma bei erster Freigabe, bei Ablehnung und wenn später weitere Kategorien freigegeben werden.
- Firma: Bionostix bei neuer Lizenz und bei Adressänderung.
- Product requests: neues Gesuch (auch bestätigter Entwurf) → Bionostix (mit Firmenname) und alle Verkäufer der Kategorie (anonym). Neues passendes Angebot → Käufer (einmal je Treffer). Antwort von Bionostix → Käufer, wenn „Notify“ angehakt. Von Bionostix vorbereitete Gesuche/Angebote → Kunde. Käufer löscht ein Gesuch (Button „Delete selected requests“, intern Status closed, 11.12.2026) → Verkäufer, die dafür ein Angebot erstellt haben (nur Gesuchsnummer, Käufer bleibt anonym); nur für diesen Käufer erstellte (private) Angebote werden dabei beendet, öffentliche bleiben aktiv.
- Bestellungen: neue verbindliche Anfrage → Verkäufer und Bionostix; zurückgezogen → Verkäufer; abgelehnt / Gegenvorschlag → Käufer; Gegenvorschlag abgelehnt → Verkäufer; angenommen → Käufer, Verkäufer und Bionostix (mit Provision); Status (bezahlt, versandt, abgeschlossen) → Käufer; neues Dokument → jeweils die Gegenseite.
- Keine E-Mail: Angebote bearbeiten/beenden, Gesuche bearbeiten, Login.
- Später: Erinnerungen (Anfrage seit X Tagen unbeantwortet, Lizenz läuft ab, Angebot läuft ab).

## Datenmodell (Kurzform)
companies, profiles, customer_groups, manufacturers, products, offers (= Angebotsposition: Charge, Verfall, Menge, EK, Aufschlag-Override, Incoterm, Stand), requests, request_items, request_item_costs (EK-Snapshot, nur Admin), request_status_history, documents.
Verkäufer (Vertragspartner) je Produkt: `products.seller` = bionostix_germany | sanicura | manufacturer, vorerst überall Sanicura (bis zur eigenen Großhandelserlaubnis). Kunde sieht ihn im Katalog. Eine Bestellung mit Produkten verschiedener Verkäufer wird beim Absenden automatisch in eine Anfrage je Verkäufer aufgeteilt (`requests.seller`), jede mit eigener PI.

## Preislogik
Verkaufspreis = round(EK × (1 + Aufschlag/100), 2). Aufschlag = Override der Angebotsposition, sonst Standardaufschlag der Kundengruppe. Preis wird beim Absenden der Anfrage gespeichert (Snapshot); endgültiger Preis wird im Angebot bestätigt.

## Anfrage-Status
new → in_review → proforma_sent (= Bestellbestätigung/Vertrag) → deposit_paid → ordered → shipped → completed.
Mit Änderungen: in_review → changes_proposed → (Kunde nimmt an) changes_accepted → proforma_sent. „Proforma sent“ direkt aus in_review nur, wenn Mengen und Preise exakt der Anfrage entsprechen. Für „Proforma sent“ müssen das PI-Dokument hochgeladen und die Zahlungsfrist eingetragen sein.
Abbrüche: declined (wir, nicht lieferbar), cancelled (Kunde; aus new/in_review/changes_proposed/changes_accepted, also nur vor der PI).
Kunde handelt bei: new (anlegen), Annahme der Änderungen (→ changes_accepted), cancelled. Alles andere Admin. Jede Änderung wird mit Zeitstempel (Sekunden) protokolliert.

## Bestellablauf (Feedback 11.11.2026)
1. Angezeigte Produkte sind ein freibleibendes Angebot.
2. Die Bestellanfrage des Kunden ist ein verbindliches Kaufangebot zu den angezeigten Bedingungen; Stornierung bis zum Erhalt der Bestellbestätigung möglich. Kunde bestätigt die AGB per Häkchen.
3. Wir klären Bestand und Preis beim Hersteller; der Hersteller reserviert die Ware unverbindlich (i. d. R. 3 Tage).
4. Bei Änderungen (Menge/Preis) muss der Kunde zuerst annehmen.
5. Die Proforma (PI) mit Anzahlung ist die Bestellbestätigung = Vertrag (nach unseren AGB). Zahlungsfrist auf der PI = Ende der Reservierung („Reserved until“, nur im Admin so benannt; Kunde sieht nur die Zahlungsfrist). Ohne Zahlung bis zur Frist wird die PI storniert: Das Portal markiert „Payment overdue“, Admins stornieren von Hand.
6. Nach Eingang der Anzahlung Bestellung beim Hersteller innerhalb der Reservierungsfrist.
AGB-Seite /terms ist ein Platzhalter, bis der Anwalt die AGB liefert.

## Compliance
- Produkte/Preise nur nach Login (Fachkreise, HWG). Öffentliche Seite: wer wir sind + „Request access“.
- Vertrag entsteht erst mit unserer Proforma (Bestellbestätigung), siehe Bestellablauf.
- BtM-Produkte: nur nach Einzelprüfung lieferbar (Hinweis unter dem Katalog; Admin sieht „BtM: check permits“). Entscheidung 12.11.2026: Kennzeichnungen Rx, Kühlware und BtM werden im Kundenkatalog nicht angezeigt; die Angaben bleiben intern am Produkt gespeichert.
- Daten in der EU (Supabase Frankfurt). Hosting Pilot: Netlify (Seiten werden in den USA berechnet, gespeichert wird nichts dort). Keine Patientendaten.
- Rechtstexte (Impressum, Datenschutz, B2B-Nutzungsbedingungen) liefert der Anwalt.

## Offene Punkte (Stand 13.11.2026)
- **Bestätigter Preis vs. Katalogpreis (mit Gabriel klären):** „Update catalog“ setzt den neuen Einkaufspreis im Katalog; der Katalogpreis je Kundengruppe ergibt sich daraus mit Aufschlag. Wird in einer Bestellung ein anderer „Confirmed price“ von Hand eingetragen (z. B. 14 € statt 12,10 €), gilt er nur für diese Bestellung – der Kunde sieht im Katalog evtl. einen anderen (niedrigeren) Preis. Optionen: A) Warnung bei Abweichung vom Katalogpreis, B) Häkchen „Also use this price in the catalog“ (Aufschlag der Charge anpassen, gilt für alle Gruppen), C) beides. Hinweis: „Update catalog“ überschreibt von Hand eingetragene Preise dieser Bestellung.
- **Bestand bei Bestellung:** wird vorerst nicht automatisch reduziert (Entscheidung 13.11.2026); Pflege über „Update catalog“ oder Excel-Import.
- **Gesuche:** umgesetzt am 18.11.2026 (siehe Ausrichtung). Später evtl. Datei-Upload für Ausschreibungslisten.
- **Märkte je Angebot beim Excel-Import:** importierte Angebote gelten vorerst für alle Länder; Einschränkung im Angebot einzeln setzen.
- **Sicherheits- und Compliance-Prüfung** des Tech-Stacks (Supabase, Vercel, Claude): Gabriel.
- **AGB:** /terms ist Platzhalter, Anwalt liefert AGB und prüft den Text zur verbindlichen Bestellung.
- **Hosting:** Pilot läuft auf Netlify (kostenlos, Funktionen in US East, deshalb etwas langsamer). Bei Ausbau: Vercel Pro (fra1) oder Netlify Pro (Frankfurt).

## Technik
Next.js (App Router, TypeScript, Tailwind) · Supabase (Postgres, Auth, Storage; Frankfurt) · Netlify (Pilot; vorher Vercel fra1) · E-Mail über IONOS-Postfach (SMTP) · Domain portal.bionostix-germany.de (DNS bei IONOS, CNAME portal → bionostix-portal.netlify.app).

## Etappen
1. Konten (GitHub, Supabase, Vercel, Resend)
2. Grundgerüst + Zugang: Startseite, Registrierung, Firmendaten + Upload, Login, Admin-Freigabe
3. Katalog + Preise: Hersteller, Produkte, Angebotspositionen, Kundengruppen, Import, Katalogansicht
4. Anfragen + Dokumente: Warenkorb, Statusverlauf, Uploads, E-Mails
5. Livegang: Rechtstexte, Domain, Testdaten löschen, Sanicura einladen
