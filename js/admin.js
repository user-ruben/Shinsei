// Prüfer-Oberfläche. Schutz passiert auf dem SERVER (siehe supabase/setup.sql), nicht hier.
const app = document.getElementById("app");
const fail = e => { console.error(e); app.append(h("p", { class: "error" }, e.message)); };
const top_ = () => h("header", {}, h("a", { href: "#", class: "logo" }, h("img", { src: "img/logo.svg", alt: "Shinsei" })), h("h1", {}, "Prüfer"));
let urls = [], renderId = 0;
const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

function login() {
  const email = h("input", { type: "email", required: true }), pw = h("input", { type: "password", required: true });
  app.replaceChildren(top_(), h("form", { onsubmit: async e => {
    e.preventDefault();
    try { await Store.signIn(email.value, pw.value); render(); } catch (err) { fail(err); }
  } }, h("label", {}, "E-Mail", email), h("label", {}, "Passwort", pw), h("button", {}, "Anmelden")));
}

async function detail(p) {
  const files = [];
  for (const f of p.manifest.files || []) {
    const blob = await Store.download(f.path);
    const info = await checkFile(blob);
    files.push(h("section", {}, h("h2", {}, `${t(f.role)}: ${f.name}`),
      h("a", { class: "btn", href: url(blob), download: f.name }, "Herunterladen"),
      Object.entries(info).map(([k, v]) => h("p", {}, `${k}: ${v}`))));
  }
  if (p.manifest.editor) {
    const data = JSON.parse(await (await Store.download(p.manifest.editor.path)).text());
    const a = analyzeText(data.events);
    const marks = await Store.getHashes(p.id);
    let ok = 0;
    for (const m of marks) if (await sha256(new Blob([JSON.stringify(data.events.slice(0, m.seq))])) === m.hash) ok++;
    const broken = a.text !== data.text || ok < marks.length || !marks.length;
    files.push(h("section", {}, h("h2", {}, `Schreibprozess: ${broken ? "auffällig" : a.result}`),
      broken && h("p", {}, "Protokoll passt nicht zum Text oder zu den Server-Fingerabdrücken."),
      a.reasons.length > 0 && h("p", {}, "Hinweise: " + a.reasons.join(", ")),
      Object.entries(a.stats).map(([k, v]) => h("p", {}, `${k}: ${v}`)),
      h("p", { class: "dim" }, "Nur ein Anhaltspunkt, kein Beweis. Die Grenzwerte sind noch nicht getestet."),
      h("pre", {}, data.text)));
  }
  const shots = p.manifest.shots || [];
  const hashes = shots.length ? await Store.getHashes(p.id) : [];
  const cards = [];
  for (const s of shots) {
    const blob = await Store.download(s.path);
    const same = hashes.filter(x => x.seq === s.seq).sort((a, b) => a.at - b.at)[0]; // erster Eintrag zählt
    const state = !same ? "kein Fingerabdruck" : same.hash === await sha256(blob) ? "unverändert" : "VERÄNDERT (z. B. geschwärzt)";
    const late = same && Math.abs(same.at - s.at) > 60000 ? ", Zeit weicht ab" : "";
    cards.push(h("figure", {}, h("a", { href: url(blob), target: "_blank" }, h("img", { src: url(blob), alt: "#" + s.seq })),
      h("figcaption", {}, h("span", {}, `#${s.seq} ${same ? new Date(same.at).toLocaleString("de") : "?"} (${s.surface}). ${state}${late}`))));
  }
  const decide = status => async () => {
    if (!confirm(`Status setzen: ${t(status)}?`)) return;
    try { p.status = status; await Store.saveProject(p); render(); } catch (e) { fail(e); }
  };
  return [h("a", { href: "#u=" + encodeURIComponent(p.user_email), class: "btn" }, "Zurück"), h("h2", {}, `${p.name} (${t(p.medium)}), ${p.user_email}`),
    h("p", {}, `Status: ${t(p.status)}. Aufgenommen: ${p.manifest.captured || 0}, eingereicht: ${shots.length}, entfernt: ${(p.manifest.captured || 0) - shots.length}.`),
    h("div", { class: "row" }, h("button", { onclick: decide("certified") }, "Zertifikat erteilen"), h("button", { onclick: decide("rejected") }, "Ablehnen")),
    ...files, h("div", { class: "grid" }, cards)];
}

function userSearch(projects) {
  const list = h("div", { class: "list" });
  const search = h("input", { type: "search", placeholder: "Nutzerkonto suchen (E-Mail)", oninput: () => show() });
  const emails = [...new Set(projects.map(x => x.user_email))].sort();
  const show = () => {
    const hits = emails.filter(e => e.toLowerCase().includes(search.value.trim().toLowerCase()));
    list.replaceChildren(...(hits.length ? hits.map(e => {
      const own = projects.filter(x => x.user_email === e), open = own.filter(x => x.status === "processing").length;
      return h("a", { href: "#u=" + encodeURIComponent(e) }, h("span", {}, e), h("span", {}, `${own.length} Projekte, ${open} offen`));
    }) : [h("p", {}, "Keine eingereichten Projekte gefunden.")]));
  };
  show();
  return [search, list];
}
function userProjects(projects, email) {
  return [h("a", { href: "#", class: "btn" }, "Alle Konten"), h("h2", {}, email),
    h("div", { class: "list" }, projects.filter(x => x.user_email === email).map(x => h("a", { href: "#" + x.id }, h("span", {}, `${x.name} (${t(x.medium)})`), h("span", {}, t(x.status)))))];
}

async function render() {
  const id = ++renderId;
  try {
    if (!Store.demo && (!(await Store.user()) || !(await Store.isAdmin()))) return login();
    app.replaceChildren(top_(), h("p", {}, "Lädt …"));
    const projects = (await Store.listProjects(true)).filter(p => p.status !== "started");
    const hash = location.hash.slice(1);
    const p = projects.find(x => x.id === hash);
    const body = p ? await detail(p) : hash.startsWith("u=") ? userProjects(projects, decodeURIComponent(hash.slice(2))) : userSearch(projects);
    if (id !== renderId) return;
    app.replaceChildren(top_(), ...body);
  } catch (e) { fail(e); }
}
window.addEventListener("hashchange", render);
storeReady.then(() => { LANG = "de"; render(); }).catch(fail);
