# Shinsei Prototyp

## 0. Logo
Deine Datei IMG_4171-vektor.svg nach `img/` kopieren und in `logo.svg` umbenennen (ersetzt den Platzhalter).

## 1. Sofort testen (ohne Installation)
ZIP entpacken, `index.html` mit Chrome oder Edge öffnen. Prüfer-Ansicht: `admin.html` im selben Browser.
Im Testmodus bleibt alles lokal, die Anmeldung ist nur simuliert.
Teste: Projekt anlegen, Aufnahme starten, 30 Minuten in einem anderen Programm arbeiten, stoppen, Bilder ansehen.

## 2. Mit Server
1. supabase.com: Projekt in einer EU-Region anlegen.
2. SQL Editor: Inhalt von `supabase/setup.sql` ausführen.
3. Project Settings > API: URL und anon/publishable Key in `js/config.js` eintragen. NIE den secret/service_role Key.
4. Authentication: "Confirm email" eingeschaltet lassen.
5. Den ganzen Ordner bei Netlify per Drag-and-drop hochladen.
6. In Supabase unter Authentication > URL Configuration deine Netlify-Adresse als Site URL eintragen.
7. Auf deiner Seite registrieren, dann die letzte Zeile von setup.sql (ohne `--`, mit deiner E-Mail) ausführen.
8. Prüfer-Ansicht: deine-adresse/admin.html

## Was der Prototyp NICHT kann
- Keine automatische Schwärzung sensibler Daten (nur von Hand).
- Keine Tastatureingaben oder Programmliste (im Browser nicht möglich).
- Keine Prüfung von Wasserzeichen (SynthID). C2PA wird nur erkannt, die Signatur NICHT geprüft.
- Kein Schutz gegen Betrug: Bilder und Zeiten entstehen beim Nutzer und könnten manipuliert werden.
- Keine Bezahlung, keine echten Zertifikate.
- Noch nicht eingereichte Bilder liegen nur in diesem Browser (Browserdaten löschen = weg).

## Vor echten Nutzern
Entwickler prüft Zugriffsregeln, Datenschutzerklärung und Einwilligungstexte fachlich erstellen lassen,
Vertrag zur Auftragsverarbeitung mit den Anbietern, Löschfristen festlegen.

## Update: Texteditor
Falls du setup.sql schon ausgeführt hattest, einmal im SQL Editor ausführen:

    alter table public.projects drop constraint projects_check, drop constraint if exists projects_mode_check;
    alter table public.projects add constraint projects_check check (mode in ('live','retro','editor')
      and not (medium = 'text' and mode = 'retro') and not (mode = 'editor' and medium <> 'text')
      and not (medium = 'photo' and mode = 'live'));
