const app = document.getElementById("app"), recbar = document.getElementById("recbar");
let user = null, menuOpen = false, urls = [], renderId = 0;
const MEDIA = ["text", "video", "photo", "graphic", "music"], MAX = 50e6;
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

// Führt eine Aktion aus, sperrt dabei den Knopf und zeigt Fehler an.
const act = fn => async e => {
  e.preventDefault();
  const btn = e.submitter || e.currentTarget;
  btn.disabled = true;
  app.querySelector(".error")?.remove();
  try { await fn(e); }
  catch (err) { console.error(err); (document.querySelector(".overlay") || app).append(h("p", { class: "error", role: "alert" }, err.message)); }
  finally { btn.disabled = false; }
};
const button = (label, fn) => h("button", { type: "button", onclick: act(fn) }, label);
const link = (label, href, cls = "btn") => h("a", { href, class: cls }, label);
const consentBox = text => { const box = h("input", { type: "checkbox" }); return [box, h("label", { class: "check" }, box, t(text))]; };

function header() {
  return [
    h("header", {},
      h("a", { href: "#/", class: "logo" }, h("img", { src: "img/logo.svg", alt: "Shinsei" })),
      h("nav", {}, link(t("profile"), "#/profile", ""), link(t("checks"), "#/checks", ""),
        h("button", { class: "burger", "aria-label": "Menu", "aria-expanded": String(menuOpen), onclick: () => { menuOpen = !menuOpen; render(); } }, h("i"), h("i"), h("i")))),
    menuOpen && h("div", { class: "menu" }, ["privacy", "about", "faq", "prices", "settings"].map(k => link(t(k), "#/" + k, "")))
  ];
}
const newsList = () => [["news1", "news1b"], ["news2", "news2b"]].map(([a, b]) => h("details", {}, h("summary", {}, t(a)), h("p", {}, t(b))));

async function projectList(onlyOpen) {
  const list = (await Store.listProjects()).filter(p => !onlyOpen || p.status === "started");
  if (!list.length) return [h("p", { class: "dim" }, t("none")), link(t("newp"), "#/new")];
  return h("div", { class: "list" }, list.map(p => h("a", { href: "#/project/" + p.id }, h("span", {}, p.name, h("span", { class: "dim" }, `  (${t(p.medium)})`)), h("span", {}, t(p.status)))));
}

function authView() {
  const email = h("input", { type: "email", required: true, autocomplete: "email" });
  const pw = h("input", { type: "password", required: true, minlength: 8 });
  const msg = h("p", { role: "status" });
  const submit = register => act(async () => {
    if (register) { if (await Store.signUp(email.value, pw.value)) { msg.textContent = t("confirmMail"); return; } }
    else await Store.signIn(email.value, pw.value);
    user = await Store.user(); go("#/");
  });
  let register = true;
  const title = h("h1", {}, t("signup")), main = h("button", {}, t("signup"));
  const other = h("button", { type: "button", onclick: () => {
    register = !register;
    title.textContent = main.textContent = t(register ? "signup" : "signin");
    other.textContent = t(register ? "signin" : "signup");
  } }, t("signin"));
  return [h("a", { class: "logo" }, h("img", { src: "img/logo.svg", alt: "Shinsei" })), title,
    Store.demo && h("p", { class: "dim" }, t("demo")),
    h("form", { onsubmit: e => submit(register)(e) }, h("label", {}, t("email"), email), h("label", {}, t("password"), pw), main, other, msg),
    h("div", { class: "row" }, langSelect())];
}
function langSelect() {
  const s = h("select", { "aria-label": t("lang"), onchange: () => { LANG = s.value; localStorage.setItem("lang", LANG); document.documentElement.lang = LANG; render(); } },
    h("option", { value: "de" }, "Deutsch"), h("option", { value: "en" }, "English"));
  s.value = LANG; return s;
}

function newView(medium) {
  if (!MEDIA.includes(medium)) return [h("h1", {}, t("newp")), h("div", { class: "row" }, MEDIA.map(m => link(t(m), "#/new/" + m)))];
  const name = h("input", { required: true, maxlength: 80 });
  const create = (label, mode) => button(t(label), async () => {
    if (!name.value.trim()) { name.focus(); throw new Error(t("projectName") + "?"); }
    const p = await Store.createProject({ name: name.value.trim(), medium, mode }); go("#/project/" + p.id);
  });
  return [h("h1", {}, t(medium)), h("label", {}, t("projectName"), name),
    h("div", { class: "row" },
      medium === "text" && create("useEditor", "editor"),
      medium !== "photo" && create("live", "live"),
      medium !== "text" && create("retro", "retro")),
    medium === "text" && h("p", { class: "dim" }, t("noTextRetro")),
    (medium === "video" || medium === "music") && h("p", { class: "dim" }, t("dawHint"))];
}

const saveLater = fn => button(t("later"), async () => { await fn(); go("#/continue"); });

async function editorView(p, head, del) {
  const editor = await createEditor(p);
  const [box, label] = consentBox("consentEdit");
  box.checked = !!p.manifest.consent;
  editor.element.hidden = !box.checked;
  box.onchange = act(async () => {
    editor.element.hidden = !box.checked;
    if (box.checked) { p.manifest.consent ||= Date.now(); await Store.saveProject(p); }
  });
  const submit = button(t("submit"), async () => {
    if (!box.checked) throw new Error(t("consentEdit"));
    const data = await editor.finish();
    try {
      if (!data.text.trim()) throw new Error(t("empty"));
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      p.manifest.editor = { path: await Store.upload(p, "text.json", blob) };
      p.status = "processing"; await Store.saveProject(p);
    } catch (e) { p.status = "started"; editor.reopen(); throw e; }
    await Draft.clear(p.id); render();
  });
  return [head, label, editor.element, h("div", { class: "row" }, saveLater(() => editor.save()), submit, del)];
}

async function retroView(p, head, del) {
  const roles = p.medium === "photo" ? ["work", "original", "bts"] : p.medium === "graphic" ? ["work", "original"] : ["work", "process"];
  const chosen = {};
  for (const r of roles) chosen[r] = await Draft.get(p.id, r);
  const [box, label] = consentBox("consent");
  box.checked = !!p.manifest.consent;
  const fields = roles.map(r => {
    const info = h("span", { class: "dim" }, chosen[r] ? `${t("savedFile")}: ${chosen[r].name}` : "");
    const input = h("input", { type: "file", accept: r === "bts" || r === "process" ? "video/*" : null, onchange: () => {
      const f = input.files[0];
      if (!f) return;
      if (f.size > MAX) { input.value = ""; info.textContent = t("tooBig"); return; }
      chosen[r] = f; info.textContent = f.name;
    } });
    return h("label", {}, t(r), input, info);
  });
  const save = async () => {
    for (const r of roles) if (chosen[r]) await Draft.put(p.id, r, chosen[r]);
    if (box.checked) p.manifest.consent ||= Date.now();
    await Store.saveProject(p);
  };
  const submit = button(t("submit"), async () => {
    if (!box.checked) throw new Error(t("consent"));
    if (roles.some(r => r !== "bts" && !chosen[r])) throw new Error(t("missing"));
    await save();
    p.manifest.files = [];
    for (const r of roles) {
      const f = chosen[r];
      if (!f) continue;
      const ext = f.name.split(".").pop().replace(/[^a-z0-9]/gi, "").slice(0, 8);
      p.manifest.files.push({ role: r, name: f.name, path: await Store.upload(p, `${r}.${ext || "bin"}`, f) });
    }
    p.status = "processing";
    try { await Store.saveProject(p); } catch (e) { p.status = "started"; throw e; }
    await Draft.clear(p.id); render();
  });
  return [head, h("p", { class: "dim" }, t("c2paHint")), h("div", { class: "fields" }, fields), label,
    h("div", { class: "row" }, saveLater(save), submit, del)];
}

async function projectView(id) {
  const p = await Store.getProject(id);
  if (!p) return [h("p", {}, t("none"))];
  const del = button(t("del"), async () => {
    if (!confirm(t("sure"))) return;
    if (Recorder.active?.project.id === p.id) Recorder.stop();
    await Store.deleteProject(p); go("#/checks");
  });
  const head = h("h1", {}, p.name);
  if (p.status !== "started") return [head, h("p", {}, `${t("submitted")} ${t(p.status)}`), h("div", { class: "row" }, del)];
  if (p.mode === "editor") return editorView(p, head, del);
  if (p.mode === "retro") return retroView(p, head, del);

  const recording = Recorder.active?.project.id === p.id;
  const shots = await Shots.list(p.id);
  const [box, label] = consentBox("consentRec");
  box.checked = !!p.manifest.consent;
  const start = button(recording ? t("stop") : t("start"), async () => {
    if (recording) return Recorder.stop();
    if (!box.checked) throw new Error(t("consentRec"));
    p.manifest.consent ||= Date.now();
    await Recorder.start(p);
  });
  const submit = button(t("submit"), async () => {
    if (Recorder.active) throw new Error(t("busy"));
    const fresh = await Store.getProject(p.id), list = await Shots.list(p.id);
    if (!list.length) throw new Error(t("needShots"));
    fresh.manifest.shots = [];
    for (const [i, s] of list.entries()) {
      submit.textContent = `${t("uploading")} ${i + 1}/${list.length}`;
      fresh.manifest.shots.push({ seq: s.seq, at: s.at, surface: s.surface, path: await Store.upload(fresh, `shot-${s.seq}.jpg`, s.blob) });
    }
    fresh.status = "processing"; await Store.saveProject(fresh);
    await Shots.clear(p.id); render();
  });
  return [head, !recording && label, !recording && h("p", { class: "dim" }, t("pickHint")),
    h("div", { class: "row" }, start, saveLater(async () => { Recorder.stop(); await Store.saveProject(p); }), !recording && submit, del),
    (p.medium === "video" || p.medium === "music") && h("p", { class: "dim" }, t("dawHint")),
    !recording && shots.length > 0 && h("p", {}, `${shots.length} ${t("images")}. ${t("redact")}`),
    !recording && h("div", { class: "grid" }, shots.map(s => h("figure", {},
      h("img", { src: url(s.blob), alt: "#" + s.seq, loading: "lazy", tabindex: 0, onclick: () => redact(s), onkeydown: e => e.key === "Enter" && redact(s) }),
      h("figcaption", {}, h("span", {}, `#${s.seq}  ${new Date(s.at).toLocaleString(LANG)}`),
        button(t("remove"), async () => { await Shots.remove(p.id, s.seq); render(); })))))];
}

// Schwärzen direkt auf dem Gerät: schwarze Kästen werden ins Bild eingebrannt.
async function redact(shot) {
  const img = await createImageBitmap(shot.blob);
  const c = h("canvas", { width: img.width, height: img.height }), ctx = c.getContext("2d");
  const boxes = []; let from = null;
  const draw = extra => {
    ctx.drawImage(img, 0, 0); ctx.fillStyle = "#000"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    for (const b of [...boxes, ...(extra ? [extra] : [])]) { ctx.fillRect(...b); ctx.strokeRect(...b); }
  };
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  const rect = e => { const [x, y] = pos(e); return [from[0], from[1], x - from[0], y - from[1]]; };
  c.onpointerdown = e => { from = pos(e); c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => from && draw(rect(e));
  c.onpointerup = e => { if (from) boxes.push(rect(e)); from = null; draw(); };
  const overlay = h("div", { class: "overlay" }, h("p", {}, t("redactDo")),
    h("div", { class: "row" }, button(t("save"), async () => {
      if (boxes.length) await Shots.put({ ...shot, blob: await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.8)) });
      overlay.remove(); render();
    }), button(t("cancel"), async () => overlay.remove())), c);
  draw(); document.body.append(overlay);
}

function profileView() {
  const name = h("input", { value: user.name, maxlength: 80 }), msg = h("p", { role: "status" });
  return [h("h1", {}, t("profile")),
    h("form", { onsubmit: act(async () => { await Store.updateName(name.value.trim()); user = await Store.user(); msg.textContent = t("saved"); }) },
      h("label", {}, t("name"), name), h("button", {}, t("save")), msg),
    h("p", {}, `${t("email")}: ${user.email}`), h("p", {}, t("plan")),
    button(t("signout"), async () => { Recorder.stop(); await Store.signOut(); user = null; go("#/"); })];
}

async function view() {
  const [page = "", arg] = location.hash.slice(2).split("/");
  switch (page) {
    case "": return [h("p", { class: "hint" }, t("keepOpen")), h("div", { class: "home" },
      h("section", { class: "news" }, link(t("news"), "#/news", "title"), newsList()),
      h("div", { class: "actions" }, link(t("cont"), "#/continue", "big"), link(t("newp"), "#/new", "big")))];
    case "news": return [h("h1", {}, t("news")), newsList()];
    case "checks": return [h("h1", {}, t("checks")), await projectList(false)];
    case "continue": return [h("h1", {}, t("cont")), await projectList(true)];
    case "new": return newView(arg);
    case "project": return projectView(arg);
    case "profile": return profileView();
    case "privacy": return [h("h1", {}, t("privacy")), h("p", {}, t("privacyHint")), h("p", { class: "dim" }, t("placeholder"))];
    case "about": case "faq": case "prices": return [h("h1", {}, t(page)), h("p", { class: "dim" }, t("placeholder"))];
    case "settings": return [h("h1", {}, t("settings")), h("label", {}, t("lang"), langSelect()), h("h2", {}, t("delAccount")),
      button(t("delAccount"), async () => { if (!confirm(t("sure"))) return; Recorder.stop(); await Store.deleteAccount(); user = null; go("#/"); })];
    default: return [h("h1", {}, "404")];
  }
}

async function render() {
  const id = ++renderId;
  try {
    const content = user ? [...header(), await view()] : authView();
    if (id !== renderId) return;
    app.replaceChildren(...content.flat(3).filter(Boolean));
    urls.splice(0, Math.max(0, urls.length - app.querySelectorAll("figure").length)).forEach(URL.revokeObjectURL);
  } catch (e) { console.error(e); app.append(h("p", { class: "error" }, e.message)); }
}

function onRecorderChange(refresh) {
  const r = Recorder.active;
  recbar.hidden = !r;
  if (r) recbar.replaceChildren(h("span", {}, `${t("recording")}: ${r.project.name}, ${r.project.manifest.captured || 0} ${t("images")}. ${r.error}`),
    h("button", { onclick: () => Recorder.stop() }, t("stop")));
  if ((refresh || r?.count === 1) && location.hash.startsWith("#/project/")) render();
}

window.addEventListener("hashchange", () => { menuOpen = false; document.querySelector(".overlay")?.remove(); render(); });
storeReady.then(async () => { document.documentElement.lang = LANG; user = await Store.user(); render(); })
  .catch(e => app.append(h("p", { class: "error" }, e.message)));
