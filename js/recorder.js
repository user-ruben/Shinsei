// Bildschirmaufnahme: alle paar Sekunden ein Bild des freigegebenen Fensters.
const Recorder = {
  active: null,

  async start(project) {
    if (this.active) throw new Error(t("busy"));
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error(t("noCapture"));
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    const video = document.createElement("video");
    video.muted = true; video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    try { await video.play(); } catch (e) { track.stop(); throw e; }

    const rec = this.active = { project, stream, video, count: 0, error: "", busy: false };
    track.addEventListener("ended", () => this.stop()); // "Freigabe beenden" im Browser
    // Zeitgeber im Web Worker, damit Hintergrund-Tabs weniger gebremst werden
    const tick = () => this.capture(rec);
    try {
      const src = `setInterval(() => postMessage(0), ${CONFIG.intervalSeconds * 1000})`;
      rec.worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      rec.worker.onmessage = tick;
    } catch { rec.timer = setInterval(tick, CONFIG.intervalSeconds * 1000); }
    await tick();
    onRecorderChange();
  },

  async capture(rec) {
    if (rec.busy || this.active !== rec) return;
    rec.busy = true;
    try {
      const { video, project } = rec;
      if (!video.videoWidth) return;
      const scale = Math.min(1, 1600 / video.videoWidth);
      const c = document.createElement("canvas");
      c.width = video.videoWidth * scale; c.height = video.videoHeight * scale;
      c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.65));
      const seq = (project.manifest.captured || 0) + 1;
      await Shots.put({ pid: project.id, seq, at: Date.now(), blob, surface: rec.stream.getVideoTracks()[0]?.getSettings().displaySurface || "?" });
      project.manifest.captured = seq; rec.count++;
      await Store.saveProject(project);
      // Fingerabdruck sofort senden: der Server notiert die Uhrzeit
      await Store.addHash(project.id, seq, await sha256(blob));
      rec.error = "";
    } catch (e) { console.error(e); rec.error = t("hashFail"); }
    finally { rec.busy = false; onRecorderChange(); }
  },

  stop() {
    const rec = this.active;
    if (!rec) return;
    this.active = null;
    rec.worker?.terminate(); clearInterval(rec.timer);
    rec.stream.getTracks().forEach(tr => tr.stop());
    onRecorderChange(true);
  }
};
window.addEventListener("beforeunload", e => { if (Recorder.active) e.preventDefault(); });
