// Einfache Dateiprüfung. Sie findet SPUREN, sie beweist nichts.
async function sha256(blob) {
  const d = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function checkFile(blob) {
  const txt = new TextDecoder("latin1").decode(await blob.arrayBuffer());
  return {
    "Größe / Size": `${(blob.size / 1e6).toFixed(2)} MB`,
    "Typ / Type": blob.type || "?",
    "C2PA-Spur (Signatur NICHT geprüft)": /c2pa/.test(txt) && /jumb|c2pa\.claim/.test(txt) ? "ja" : "nein",
    "EXIF-Kameradaten": txt.slice(0, 200000).includes("Exif\0\0") ? "ja" : "nein",
    "KI-Kennzeichnung in Metadaten": /trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia/i.test(txt) ? "GEFUNDEN" : "nicht gefunden",
    "SHA-256": await sha256(blob)
  };
}
