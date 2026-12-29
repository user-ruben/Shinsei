// Jeder Eintrag: [Deutsch, Englisch]
const TEXT = {
 profile:["Profil","Profile"], checks:["Prüfungen","Reviews"], news:["News","News"],
 cont:["Weitermachen","Continue"], newp:["Neues Projekt","New project"],
 privacy:["Datenschutz","Privacy"], about:["Über uns","About us"], faq:["FAQ","FAQ"], prices:["Preise","Pricing"], settings:["Einstellungen","Settings"],
 placeholder:["Platzhalter. Dieser Text wird noch erstellt.","Placeholder. This text has not been written yet."],
 privacyHint:["Während einer Aufnahme dürfen keine sensiblen Daten (z. B. Passwörter) sichtbar sein. In diesem Prototyp gibt es keine automatische Erkennung: Prüfe und schwärze deine Bilder selbst, bevor du sie einreichst.","No sensitive data (e.g. passwords) may be visible while recording. This prototype has no automatic detection: review and black out your images yourself before submitting."],
 signup:["Konto anlegen","Create account"], signin:["Anmelden","Sign in"], signout:["Abmelden","Sign out"],
 email:["E-Mail","Email"], password:["Passwort (mind. 8 Zeichen)","Password (min. 8 characters)"], name:["Name","Name"], save:["Speichern","Save"], saved:["Gespeichert","Saved"],
 confirmMail:["Bitte bestätige deine E-Mail und melde dich dann an.","Please confirm your email, then sign in."],
 demo:["Testmodus: Alles bleibt nur in diesem Browser. Das Passwort wird nicht gespeichert oder geprüft.","Test mode: everything stays in this browser. The password is not stored or checked."],
 plan:["Abo: kostenlose Testversion","Plan: free test version"], lang:["Sprache","Language"],
 delAccount:["Konto und alle Daten löschen","Delete account and all data"], sure:["Wirklich endgültig löschen?","Delete permanently?"],
 news1:["Willkommen bei Shinsei","Welcome to Shinsei"], news1b:["Dies ist eine Test-Neuigkeit.","This is a test news item."],
 news2:["Prototyp gestartet","Prototype launched"], news2b:["Die Grundfunktionen können jetzt getestet werden.","The core features can now be tested."],
 none:["Noch keine Projekte.","No projects yet."],
 started:["angefangen","started"], processing:["in Bearbeitung","in review"], certified:["Zertifikat erhalten","certified"], rejected:["nicht bestätigt","not confirmed"],
 text:["Text","Text"], video:["Video","Video"], photo:["Foto","Photo"], graphic:["Grafik/Illustration","Graphic/illustration"], music:["Musik","Music"],
 projectName:["Projektname","Project name"], retro:["Nachträgliche Prüfung (Werk ist fertig)","Review afterwards (work is finished)"], live:["Entstehungsprozess dokumentieren","Document the creation process"],
 noTextRetro:["Für Text ist keine nachträgliche Prüfung möglich.","Text cannot be reviewed afterwards."],
 work:["Fertiges Werk","Finished work"], original:["Originaldatei (z. B. RAW oder Projektdatei)","Original file (e.g. RAW or project file)"], process:["Videoaufnahme der Entstehung","Video of the creation process"],
 c2paHint:["Wenn möglich mit Herkunftsdaten (C2PA). Maximal 50 MB pro Datei.","With provenance data (C2PA) if possible. Max. 50 MB per file."],
 tooBig:["Eine Datei ist größer als 50 MB.","A file is larger than 50 MB."],
 consent:["Ich bin einverstanden, dass meine eingereichten Dateien und Bilder zur Prüfung gespeichert und angesehen werden.","I agree that my submitted files and images are stored and viewed for review."],
 consentRec:["Ich bin einverstanden, dass alle paar Sekunden ein Bild des freigegebenen Fensters gespeichert wird. Hochgeladen werden Bilder erst beim Einreichen, vorher nur ein Fingerabdruck (Hash).","I agree that an image of the shared window is saved every few seconds. Images are uploaded only on submission; before that only a fingerprint (hash)."],
 submit:["Projekt abschließen und prüfen","Finish project and request review"], uploading:["Wird hochgeladen …","Uploading …"],
 start:["Ich arbeite jetzt daran","I am working on it now"], stop:["Aufnahme stoppen","Stop recording"], recording:["Aufnahme läuft","Recording"], images:["Bilder","images"],
 pickHint:["Wähle im nächsten Schritt möglichst nur das Fenster deines Programms. Lass diesen Tab offen.","Next, preferably share only your program's window. Keep this tab open."],
 noCapture:["Dieser Browser kann keine Bildschirmaufnahme. Nutze Chrome, Edge oder Firefox am PC oder Mac.","This browser cannot capture the screen. Use Chrome, Edge or Firefox on a PC or Mac."],
 busy:["Es läuft bereits eine Aufnahme.","A recording is already running."],
 hashFail:["Fingerabdruck konnte nicht gesendet werden. Prüfe deine Verbindung.","Could not send the fingerprint. Check your connection."],
 redact:["Bild antippen, um Bereiche zu schwärzen.","Tap an image to black out areas."], redactDo:["Ziehe Rechtecke über sensible Stellen. Das Speichern ist endgültig.","Drag rectangles over sensitive parts. Saving is permanent."],
 remove:["Löschen","Delete"], cancel:["Abbrechen","Cancel"], needShots:["Nimm zuerst mindestens ein Bild auf.","Record at least one image first."],
 useEditor:["Im Shinsei-Editor schreiben","Write in the Shinsei editor"], later:["Speichern und später weitermachen","Save and continue later"],
 noPaste:["Einfügen ist in diesem Editor nicht möglich.","Pasting is not possible in this editor."], empty:["Der Text ist leer.","The text is empty."],
 consentEdit:["Ich bin einverstanden, dass im Editor jede Änderung mit Zeitstempel gespeichert und beim Einreichen geprüft wird.","I agree that every change in the editor is stored with a timestamp and reviewed on submission."],
 dawHint:["„Entstehungsprozess dokumentieren“ bezieht sich auf die Arbeit in einem Schnittprogramm oder einer DAW. Die Web-App filmt nichts im realen Raum.","“Document the creation process” refers to work in a video editor or DAW. The web app does not film anything in the real world."],
 keepOpen:["Wichtig: Browser und Tab müssen während jeder aktiven Arbeit für eine Prüfung geöffnet bleiben.","Important: keep the browser and this tab open during all active work for a review."],
 bts:["Behind-the-Scenes-Video vom Shooting (optional)","Behind-the-scenes video of the shoot (optional)"],
 savedFile:["Gespeichert","Saved"], missing:["Es fehlen Dateien.","Files are missing."],
 del:["Projekt löschen","Delete project"], submitted:["Eingereicht. Status:","Submitted. Status:"]
};
let LANG = localStorage.getItem("lang") || (navigator.language.startsWith("de") ? "de" : "en");
const t = k => (TEXT[k] || [k, k])[LANG === "de" ? 0 : 1];

// Sicherer Baukasten für HTML: Text wird nie als Code ausgeführt.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
}
