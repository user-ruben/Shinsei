// ---------- Lokaler Speicher im Browser (IndexedDB) ----------
const dbReady = new Promise((ok, no) => {
  const r = indexedDB.open("shinsei", 1);
  r.onupgradeneeded = () => ["projects", "files", "shots", "hashes"].forEach(s => r.result.createObjectStore(s));
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function idb(store, method, ...args) {
  const db = await dbReady;
  return new Promise((ok, no) => {
    const tx = db.transaction(store, method.startsWith("get") ? "readonly" : "readwrite");
    const req = tx.objectStore(store)[method](...args);
    tx.oncomplete = () => ok(req.result); tx.onerror = () => no(tx.error);
  });
}
const range = prefix => IDBKeyRange.bound(prefix, prefix + "\uffff");

// Noch nicht eingereichte Bilder bleiben IMMER nur auf diesem Gerät.
const Shots = {
  key: (pid, seq) => `${pid}/${String(seq).padStart(6, "0")}`,
  put: s => idb("shots", "put", s, Shots.key(s.pid, s.seq)),
  list: pid => idb("shots", "getAll", range(pid + "/")),
  remove: (pid, seq) => idb("shots", "delete", Shots.key(pid, seq)),
  clear: pid => idb("shots", "delete", range(pid + "/"))
};

// ---------- Testmodus ----------
const demoStore = {
  demo: true,
  async user() { return JSON.parse(localStorage.getItem("user") || "null"); },
  async signUp(email) { localStorage.setItem("user", JSON.stringify({ id: "demo", email, name: "" })); },
  async signIn(email) { return this.signUp(email); },
  async signOut() { localStorage.removeItem("user"); },
  async updateName(name) { const u = await this.user(); localStorage.setItem("user", JSON.stringify({ ...u, name })); },
  async isAdmin() { return true; },
  async listProjects() { return (await idb("projects", "getAll")).sort((a, b) => b.created - a.created); },
  getProject: id => idb("projects", "get", id),
  async createProject(data) {
    const u = await this.user();
    const p = { id: crypto.randomUUID(), status: "started", created: Date.now(), user_email: u.email, user_id: u.id, manifest: {}, ...data };
    await idb("projects", "put", p, p.id); return p;
  },
  saveProject: p => idb("projects", "put", p, p.id),
  async addHash(pid, seq, hash) { await idb("hashes", "put", { seq, hash, at: Date.now() }, Shots.key(pid, seq)); },
  getHashes: pid => idb("hashes", "getAll", range(pid + "/")),
  async upload(p, filename, blob) { const path = `${p.user_id}/${p.id}/${filename}`; await idb("files", "put", blob, path); return path; },
  download: path => idb("files", "get", path),
  async deleteProject(p) {
    await idb("files", "delete", range(`${p.user_id}/${p.id}/`));
    await idb("hashes", "delete", range(p.id + "/"));
    await Shots.clear(p.id); await Draft.clear(p.id); await idb("projects", "delete", p.id);
  },
  async deleteAccount() { for (const p of await this.listProjects()) await this.deleteProject(p); await this.signOut(); }
};

// ---------- Server (Supabase) ----------
function serverStore() {
  const sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const bucket = () => sb.storage.from("evidence");
  const row = r => ({ ...r, created: Date.parse(r.created_at) });
  return {
    demo: false,
    async user() {
      const u = (await sb.auth.getSession()).data.session?.user;
      return u ? { id: u.id, email: u.email, name: u.user_metadata.name || "" } : null;
    },
    async signUp(email, password) { const d = check(await sb.auth.signUp({ email, password })); return !d.session; },
    async signIn(email, password) { check(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { check(await sb.auth.signOut()); },
    async updateName(name) { check(await sb.auth.updateUser({ data: { name } })); },
    async isAdmin() { return check(await sb.rpc("is_admin")); },
    async listProjects(all) {
      let q = sb.from("projects").select("*").order("created_at", { ascending: false });
      if (!all) q = q.eq("user_id", (await this.user()).id);
      return check(await q).map(row);
    },
    async getProject(id) { const d = check(await sb.from("projects").select("*").eq("id", id).maybeSingle()); return d && row(d); },
    async createProject(data) {
      const u = await this.user();
      return row(check(await sb.from("projects").insert({ ...data, user_id: u.id, user_email: u.email, manifest: {} }).select().single()));
    },
    async saveProject(p) { check(await sb.from("projects").update({ status: p.status, manifest: p.manifest }).eq("id", p.id).select().single()); },
    async addHash(pid, seq, hash) { check(await sb.from("shot_hashes").insert({ project_id: pid, seq, hash })); },
    async getHashes(pid) {
      // seitenweise, weil Supabase pro Anfrage höchstens 1000 Zeilen liefert
      const all = [];
      for (let from = 0; ; from += 1000) {
        const part = check(await sb.from("shot_hashes").select("seq,hash,created_at").eq("project_id", pid).order("seq").range(from, from + 999));
        all.push(...part.map(x => ({ ...x, at: Date.parse(x.created_at) })));
        if (part.length < 1000) return all;
      }
    },
    async upload(p, filename, blob) {
      const path = `${p.user_id}/${p.id}/${filename}`;
      check(await bucket().upload(path, blob, { upsert: true, contentType: blob.type || "application/octet-stream" }));
      return path;
    },
    async download(path) { return check(await bucket().download(path)); },
    async deleteProject(p) {
      const folder = `${p.user_id}/${p.id}`;
      for (;;) {
        const files = check(await bucket().list(folder, { limit: 100 }));
        if (!files.length) break;
        const gone = check(await bucket().remove(files.map(f => `${folder}/${f.name}`)));
        if (!gone.length) throw new Error("Dateien konnten nicht gelöscht werden.");
      }
      check(await sb.from("projects").delete().eq("id", p.id));
      await Shots.clear(p.id); await Draft.clear(p.id);
    },
    async deleteAccount() {
      for (const p of await this.listProjects()) await this.deleteProject(p);
      check(await sb.rpc("delete_own_account")); await sb.auth.signOut({ scope: "local" });
    }
  };
}

let Store = demoStore;
const storeReady = new Promise((ok, no) => {
  if (!CONFIG.supabaseUrl) return ok();
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  s.onload = () => { Store = serverStore(); ok(); };
  s.onerror = () => no(new Error("Supabase konnte nicht geladen werden."));
  document.head.append(s);
});
