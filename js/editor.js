// Shinsei-Editor: reiner Text. Jede Änderung wird mit Zeitstempel protokolliert.
const Draft = {
  key: (pid, part) => `draft/${pid}/${part}`,
  get: (pid, part) => idb("files", "get", Draft.key(pid, part)),
  put: (pid, part, value) => idb("files", "put", value, Draft.key(pid, part)),
  clear: pid => idb("files", "delete", range(`draft/${pid}/`))
};
// Ergebnis: [Position, gelöschte Zeichen, eingefügter Text]
function textDiff(a, b) {
  let p = 0, s = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return [p, a.length - p - s, b.slice(p, b.length - s)];
}
const hashText = str => sha256(new Blob([str]));

async function createEditor(project) {
  const data = await Draft.get(project.id, "editor") || { text: "", events: [] };
  data.events.push({ t: Date.now(), s: 1 }); // neue Sitzung
  const area = h("textarea", { class: "editor", spellcheck: "false", autocomplete: "off", autocorrect: "off", autocapitalize: "off", "aria-label": "Text" });
  area.value = data.text;
  const note = h("p", { class: "dim", role: "status" });
  let saving = Promise.resolve(), sent = 0, closed = false;
  const save = () => (saving = saving.then(() => closed || Draft.put(project.id, "editor", data))
    .catch(e => { console.error(e); note.textContent = e.message; }));
  // Fingerabdruck des Protokolls an den Server (dort mit Serverzeit)
  const anchor = async () => {
    const n = data.events.length;
    if (closed || n === sent) return;
    try { await Store.addHash(project.id, n, await hashText(JSON.stringify(data.events.slice(0, n)))); sent = n; }
    catch (e) { console.error(e); note.textContent = t("hashFail"); }
  };
  const block = () => { data.events.push({ t: Date.now(), b: 1 }); note.textContent = t("noPaste"); save(); };
  area.addEventListener("paste", e => { e.preventDefault(); block(); });
  area.addEventListener("drop", e => { e.preventDefault(); block(); });
  area.addEventListener("beforeinput", e => {
    if (/insertFrom|insertReplacement|historyUndo|historyRedo/.test(e.inputType)) { e.preventDefault(); block(); }
  });
  area.addEventListener("input", () => {
    const [p, d, i] = textDiff(data.text, area.value);
    if (i.length > 40) { area.value = data.text; return block(); } // zweite Sicherung gegen Einfügen
    if (!d && !i) return;
    data.events.push({ t: Date.now(), p, d, i });
    data.text = area.value; note.textContent = ""; save();
  });
  const timer = setInterval(() => area.isConnected ? anchor() : clearInterval(timer), 60000);
  return {
    element: h("div", {}, area, note),
    async save() { await save(); await anchor(); return data; },
    async finish() { await save(); await anchor(); closed = true; clearInterval(timer); return data; },
    reopen() { closed = false; }
  };
}
