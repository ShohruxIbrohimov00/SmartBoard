"use strict";
// Every imported PDF page keeps its own small PDF. When a page is enlarged, the part
// on the screen is drawn again from it, so small print stays sharp.
const res = (name) => window.bundled?.[name] || "/web/vendor/" + name;
let pdfEngine;
async function openPDF(data) {
  if (!pdfEngine) {
    pdfEngine = await import(res("pdf.min.mjs"));
    pdfEngine.GlobalWorkerOptions.workerSrc = res("pdf.worker.min.mjs");
  }
  return pdfEngine.getDocument({
    data: new Uint8Array(data),
    isEvalSupported: false,
    useSystemFonts: true,
    stopAtErrors: false,
  }).promise;
}
function canvas(w, h) {
  const c = el("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
function jpeg(c, quality = 0.92) {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Rasmni tayyorlab bo‘lmadi"))),
      "image/jpeg",
      quality,
    ),
  );
}
const openSheets = new Map(); // file name -> promise of { doc, p } or null
async function startSharp(pdf, base) {
  const doc = await openPDF(await pdf.arrayBuffer()),
    p = await doc.getPage(1),
    v = p.getViewport({ scale: 1 });
  // A page taken out of a damaged file may differ. The picture made at import is right.
  const vp = p.getViewport({ scale: 640 / v.width }),
    c = canvas(vp.width, vp.height);
  await p.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  const picture = await createImageBitmap(base);
  const grey = (source) => {
    const s = canvas(48, 64),
      g = s.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(source, 0, 0, 48, 64);
    return g.getImageData(0, 0, 48, 64).data;
  };
  const a = grey(c),
    b = grey(picture);
  picture.close();
  let gap = 0;
  for (let i = 0; i < a.length; i++) gap += Math.abs(a[i] - b[i]);
  if (gap / a.length > 14) {
    await doc.destroy();
    return null;
  }
  return { doc, p, width: v.width };
}
// Draws a region [x, y, w, h] of a page 1600 units wide with `density` pixels a unit.
async function pdfRegion(id, pdf, base, [x, y, w, h], density) {
  if (!openSheets.has(id)) {
    openSheets.set(
      id,
      startSharp(pdf, base).catch(() => null),
    );
    for (const [k, old] of openSheets) {
      if (openSheets.size <= 3) break;
      openSheets.delete(k);
      old.then((o) => o?.doc.destroy());
    }
  }
  const o = await openSheets.get(id);
  if (!o) return null;
  const c = canvas(w * density, h * density);
  await o.p.render({
    canvasContext: c.getContext("2d"),
    viewport: o.p.getViewport({
      scale: (1600 * density) / o.width,
      offsetX: -x * density,
      offsetY: -y * density,
    }),
  }).promise;
  const blob = await jpeg(c, 0.94);
  c.width = c.height = 1;
  return blob;
}
