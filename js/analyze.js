// Einfache Faustregeln. Die Grenzwerte sind GESCHÄTZT und nicht an echten Daten geprüft.
function analyzeText(events) {
  const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const cv = a => Math.sqrt(avg(a.map(x => (x - avg(a)) ** 2))) / (avg(a) || 1);
  let text = "", last = null, run = 0, typed = 0, revisions = 0, blocked = 0, big = 0, active = 0;
  const start = [], word = [], inner = [], punct = [], keys = [], windows = [];
  let winTime = 0, winChars = 0;
  const endRun = () => { if (run >= 6) revisions++; run = 0; };
  for (const e of events) {
    if (e.s) { last = null; endRun(); continue; }
    if (e.b) { blocked++; continue; }
    const gap = last === null ? null : e.t - last; last = e.t;
    const atEnd = e.p + e.d >= text.length - 1;
    if (e.d && !e.i) { run += e.d; if (e.d >= 6) revisions++, run = 0; }
    else { endRun(); if (!atEnd || e.d >= 6) revisions++; }
    if (e.i) {
      typed += e.i.length;
      if (e.i.length > 15) big++;
      const before = text.slice(0, e.p), c = e.i[0];
      if (gap !== null && gap < 60000 && atEnd && e.i.length === 1) {
        if (/[,.!?;:"„“]/.test(c)) punct.push(gap);
        else if (/(^|[.!?]\s+|\n)$/.test(before)) start.push(gap);
        else if (/\s$/.test(before)) word.push(gap);
        else inner.push(gap);
        if (gap < 2000) keys.push(gap);
      }
    }
    if (gap !== null && gap < 60000) { // Tempo je 10 Sekunden aktiver Zeit
      active += gap; winTime += gap; winChars += e.i.length;
      if (winTime >= 10000) { windows.push(winChars / winTime); winTime = 0; winChars = 0; }
    }
    text = text.slice(0, e.p) + e.i + text.slice(e.p + e.d);
  }
  endRun();
  const flags = [], hard = [];
  if (start.length >= 5 && word.length >= 20 && avg(start) / avg(word) < 1.5) flags.push("kaum Denkpausen vor neuen Sätzen");
  if (revisions / (typed / 500 || 1) < 1) flags.push("kaum Umformulierungen");
  if (windows.length >= 6 && cv(windows) < 0.3) flags.push("sehr gleichmäßiges Tempo");
  if (punct.length >= 10 && inner.length >= 30 && avg(punct) / avg(inner) < 1.3) flags.push("keine Mikropausen vor Satzzeichen");
  if (keys.length >= 100 && cv(keys) < 0.25) hard.push("maschinenhaft gleicher Anschlag");
  if (big > 2) hard.push("mehrfach lange Textblöcke auf einmal");
  const enough = typed >= 500 && windows.length >= 6;
  const result = hard.length || (enough && flags.length >= 3) ? "auffällig" : enough ? "unauffällig" : "zu wenig Daten";
  return { result, reasons: [...hard, ...flags], text,
    stats: { "Getippte Zeichen": typed, "Aktive Minuten": (active / 60000).toFixed(1), "Größere Überarbeitungen": revisions, "Blockierte Einfügeversuche": blocked } };
}
