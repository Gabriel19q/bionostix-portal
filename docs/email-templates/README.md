# E-Mail-Vorlagen für Supabase (Login-Mails)

Die Mails „E-Mail bestätigen“ und „Passwort zurücksetzen“ verschickt Supabase, nicht das Portal.
Ihr Aussehen wird im Supabase-Dashboard eingestellt: Authentication → Emails → Templates.

| Vorlage in Supabase | Betreff | Datei |
|---|---|---|
| Confirm signup | Confirm your email address – Bionostix Germany Partner Portal | supabase-confirm-signup.html |
| Reset password | Reset your password – Bionostix Germany Partner Portal | supabase-reset-password.html |

Inhalt der Datei komplett in das Feld „Message body“ kopieren, Betreff eintragen, speichern.
Die Links führen auf `/auth/confirm` im Portal (funktioniert in jedem Browser, der Nutzer ist danach direkt angemeldet). Deshalb die Vorlagen erst einfügen, wenn diese Seite live ist.
Das Logo kommt von https://portal.bionostix-germany.de/brand/email-logo.png (erst nach der Veröffentlichung auf `main` erreichbar).
Alle anderen Mails (Freigabe, Bestellungen, Newsletter) baut das Portal selbst in `src/lib/email.ts`.
