"use strict";
const assets = new Map(),
  uploaded = new Set(),
  requesting = new Map();
let db,
  restored,
  readyToSave = false,
  model = null,
  loadId = 0,
  shownAid = null, // The file now in #picture or #model.
  activeImage = null,
  turning = false,
  moving = false,
  selected = 0,
  abortTask = false;
const assetID = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const waitRequest = (req) =>
  new Promise((ok, no) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
async function restore() {
  if (pupil) return;
  try {
    const req = indexedDB.open("smartboard-books", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("book");
    db = await waitRequest(req);
    const store = db.transaction("book").objectStore("book");
    const saved = await waitRequest(store.get("current"));
    if (saved && saved.pages.length) {
      const keys = [
        ...new Set([...saved.pages, ...(saved.sheets || [])].flatMap(fileIDs)),
      ];
      const files = db.transaction("book").objectStore("book");
      await Promise.all(
        keys.map(async (k) => {
          const file = await waitRequest(files.get(k));
          if (file) assets.set(k, file);
        }),
      );
      pages = saved.pages;
      useSheets(saved.sheets || []);
      pageNo = saved.pageNo;
      if (saved.cloud) cloud = saved.cloud;
      scrollTarget = pageNo;
      render();
    } else {
      const prev = JSON.parse(
        localStorage.getItem("smartboard.draft") || "null",
      );
      if (prev?.pages?.length) {
        for (const a of prev.pages) {
          if (a.image) {
            a.aid = assetID();
            assets.set(a.aid, await (await fetch(a.image)).blob());
            delete a.image;
          }
          a.h = 900;
        }
        pages = prev.pages;
        pageNo = prev.pageNo;
        scrollTarget = pageNo;
        render();
      }
    }
    readyToSave = true;
    save();
  } catch {
    showLocal(false);
    toast("Qurilmada saqlash imkonsiz. PDF nusxa oling.");
  }
}
let dirty = new Set();
function save() {
  if (pupil || !db || !readyToSave) return;
  const all = allPages(),
    keys = new Set(all.flatMap(fileIDs));
  // A deleted picture must survive for as long as undo can bring it back.
  if ([...assets.keys()].some((k) => !keys.has(k)))
    for (const old of [
      ...undo,
      ...redo,
      ...[...histories.values()].flat(2),
      { ink: clipboard },
    ])
      fileIDs(old).forEach((k) => keys.add(k));
  const tx = db.transaction("book", "readwrite"),
    store = tx.objectStore("book");
  store.put({ pages, sheets: all.slice(pages.length), pageNo, cloud }, "current");
  const changed = [];
  for (const [k, blob] of assets) {
    if (!keys.has(k)) {
      store.delete(k);
      assets.delete(k);
      dropPicture(k);
      dirty.delete(k);
    } else if (!dirty.has(k)) {
      store.put(blob, k);
      changed.push(k);
    }
  }
  tx.oncomplete = () => {
    showLocal(true);
    changed.forEach((k) => {
      if (assets.has(k)) dirty.add(k);
    });
  };
  tx.onabort = () => {
    showLocal(false);
    toast("Qurilmada joy yetarli emas. Daftarni PDF saqlang.");
  };
}
async function uploadFiles(a) {
  for (const id of fileIDs(a)) await uploadFile(id);
}
async function uploadFile(id) {
  const r = room;
  if (pupil || !r || uploaded.has(id) || !assets.has(id)) return;
  uploaded.add(id);
  try {
    const resp = await fetch("/asset/" + r.rid + "/" + id, {
      method: "PUT",
      headers: { "x-teacher": r.key },
      body: assets.get(id),
      priority: "low",
    });
    if (!resp.ok) throw Error();
  } catch {
    uploaded.delete(id);
    toast("Faylni uzatib bo‘lmadi. Sahifani qayta oching.");
  }
}
async function fetchFile(id) {
  if (requesting.has(id)) return requesting.get(id);
  const promise = findFile(id);
  requesting.set(id, promise);
  try {
    return await promise;
  } finally {
    requesting.delete(id);
  }
}
async function findFile(id) {
  if (assets.has(id)) return assets.get(id);
  if (!pupil || !(room || replay)) throw Error("Fayl topilmadi");
  const wanted = () =>
    [parent(), ...sheets.values()].some((a) => fileIDs(a).includes(id));
  for (let i = 0; i < 8; i++) {
    if (!wanted()) return null;
    const r = await fetch(
      (replay ? "/record/" + location.pathname.split("/")[2] + "/asset/" : "/asset/" + room.rid + "/") + id,
      { priority: "low" },
    );
    if (r.status === 200) {
      const blob = await r.blob();
      assets.set(id, blob);
      if (assets.size > 24) {
        const old = assets.keys().next().value;
        assets.delete(old);
        dropPicture(old);
      }
      return blob;
    }
    await new Promise((r) => setTimeout(r, Math.min(4000, 500 * (i + 1))));
  }
  throw Error("Fayl kutilmoqda…");
}
function applyView() {
  placeSurfaces();
  if (picked) drawPicked();
  const [z, , , w = 1, h = 1] = page().view || [1];
  ui.set({ zoom: z, maxZoom: MAX_ZOOM, canPan: w < 1 || h < 1 });
  if (w >= 1 && h >= 1) moving = false;
  modeUI();
  sharpen();
}
function modeUI() {
  ui.set({ model: !!page().model, turning, moving });
  $("#board").style.cursor = pupil
    ? "auto"
    : moving || turning
      ? "grab"
      : "crosshair";
}
function applyPose() {
  if (model) model.draw(parent().pose);
}
// Around a screen point, or around the middle of what is visible.
function setZoom(z, cx, cy) {
  z = clamp(z, 1, MAX_ZOOM);
  if (cx === undefined) {
    const r = board.getBoundingClientRect(),
      f = stage.getBoundingClientRect();
    cx = (Math.max(r.left, f.left) + Math.min(r.right, f.right)) / 2;
    cy = (Math.max(r.top, f.top) + Math.min(r.bottom, f.bottom)) / 2;
  }
  zoomAt(z, ...pointUnder(cx, cy), cx, cy);
  sendView(true);
  sendFocus();
}
let sharpTimer,
  sharpRun = 0,
  sharpNow = null;
function sharpen() {
  clearTimeout(sharpTimer);
  sharpTimer = setTimeout(paintSharp, 170);
}
function clearSharp() {
  sharpRun++;
  $("#sharp").removeAttribute("href");
  if (sharpNow) URL.revokeObjectURL(sharpNow.url);
  sharpNow = null;
}
async function paintSharp() {
  const a = page();
  if (!a.pdf || !assets.has(a.aid) || !stage) return;
  const box = board.getBoundingClientRect(),
    f = stage.getBoundingClientRect(),
    [x, y, w, h] = visible(a),
    unit = w / Math.max(1, box.width),
    dpr = Math.min(devicePixelRatio || 1, 3);
  if ((1600 * dpr) / unit < (a.px || 1700) * 1.15) return;
  // What is on the screen, and a little more for small moves.
  const m = 0.12 * f.width;
  const x0 = Math.max(0, x + (Math.max(box.left, f.left) - m - box.left) * unit),
    y0 = Math.max(0, y + (Math.max(box.top, f.top) - m - box.top) * unit),
    x1 = Math.min(1600, x + (Math.min(box.right, f.right) + m - box.left) * unit),
    y1 = Math.min(a.h, y + (Math.min(box.bottom, f.bottom) + m - box.top) * unit);
  if (x1 - x0 < 1 || y1 - y0 < 1) return;
  const density = Math.min(
    dpr / unit,
    Math.sqrt(9e6 / ((x1 - x0) * (y1 - y0))),
  );
  const s = sharpNow,
    k = m * unit * 0.9;
  if (
    s?.aid === a.aid &&
    s.density > density * 0.85 &&
    s.x <= Math.max(0, x0 + k) &&
    s.y <= Math.max(0, y0 + k) &&
    s.X >= Math.min(1600, x1 - k) &&
    s.Y >= Math.min(a.h, y1 - k)
  )
    return;
  const run = ++sharpRun;
  try {
    const pdf = await fetchFile(a.pdf);
    if (!pdf || run !== sharpRun) return;
    const blob = await pdfRegion(
      a.pdf,
      pdf,
      assets.get(a.aid),
      [x0, y0, x1 - x0, y1 - y0],
      density,
    );
    if (!blob || run !== sharpRun || page().aid !== a.aid) return;
    const url = URL.createObjectURL(blob),
      old = sharpNow?.url;
    const img = new Image();
    img.src = url;
    await img.decode();
    if (run !== sharpRun) return URL.revokeObjectURL(url);
    const node = $("#sharp");
    for (const [name, v] of Object.entries({
      x: x0,
      y: y0,
      width: x1 - x0,
      height: y1 - y0,
      href: url,
    }))
      node.setAttribute(name, v);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
    sharpNow = { aid: a.aid, url, density, x: x0, y: y0, X: x1, Y: y1 };
  } catch {
    // The picture made at import stays.
  }
}
function busy(text) {
  $("#busy").textContent = text;
  $("#busy").hidden = !text;
}
async function showMedia(a) {
  const id = ++loadId,
    svg = $("#board"),
    same = a.aid && shownAid === a.aid,
    orbiting = turning;
  svg.dataset.ratio = 1600 / (a.h || 900);
  drawBackground(a);
  svg
    .querySelector(":scope>rect")
    .setAttribute("fill", a.model ? "transparent" : "white");
  turning = false;
  moving = false;
  $("#model").hidden = !a.model;
  for (const n of [$("#picture"), $("#sharp")])
    n.style.display = a.aid && !a.model ? "" : "none";
  busy("");
  // A solution sheet covers the page for a moment. The page keeps its picture.
  if (a.sheet) return fit();
  if (same) {
    turning = !!a.model && orbiting;
    if (a.model) applyPose();
    return fit();
  }
  shownAid = null;
  clearSharp();
  model?.dispose();
  model = null;
  $("#model").replaceChildren();
  $("#picture").removeAttribute("href");
  activeImage = null;
  fit();
  if (!a.aid) return;
  busy("Yuklanmoqda…");
  try {
    const file = await fetchFile(a.aid);
    if (id !== loadId || !file) return;
    if (a.model) {
      const loaded = await (await import(res("model.mjs"))).load(file);
      if (id !== loadId) {
        loaded.dispose();
        return;
      }
      model = loaded;
      $("#model").append(loaded.canvas);
      shownAid = a.aid;
      applyPose();
      if (!pupil) {
        turning = true;
        modeUI();
      }
    } else {
      activeImage = pageURL(a.aid);
      $("#picture").setAttribute("href", activeImage);
      shownAid = a.aid;
      sharpen();
    }
    busy("");
  } catch (e) {
    if (id === loadId)
      busy(
        a.model ? "3D model ochilmadi. WebGL 2 va oddiy GLB kerak." : e.message,
      );
  }
}
function toggleMoving() {
  finishSolid();
  moving = !moving;
  turning = false;
  modeUI();
}
function toggleTurning() {
  finishSolid();
  turning = !turning;
  moving = false;
  modeUI();
}
function setupNavigation() {
  let drag,
    last = 0;
  const svg = $("#board");
  const transmit = () => {
    const a = page();
    if (drag.kind === "pose")
      send({ t: "pose", n: surfaceName(), pose: a.pose, aid: a.aid });
    else sendView(true);
  };
  svg.addEventListener("pointerdown", (e) => {
    if ((!moving && !turning) || drag || pupil || e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    const kind = turning ? "pose" : "view";
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      kind,
      origin: turning ? page().pose || [0.18, -0.32, 1] : visible(page()),
    };
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const b = svg.getBoundingClientRect(),
      dx = (e.clientX - drag.x) / b.width,
      dy = (e.clientY - drag.y) / b.height;
    const [i, j, k] = drag.origin;
    if (drag.kind === "pose") {
      page().pose = [clamp(i + dy * 4, -Math.PI, Math.PI), j + dx * 6, k];
      applyPose();
    } else {
      const a = page(),
        [x, y, w, h] = drag.origin;
      setOrigin(a, x - dx * w, y - dy * h);
      applyView();
    }
    if (performance.now() - last > 50) {
      transmit();
      last = performance.now();
    }
  });
  svg.addEventListener("lostpointercapture", (e) => {
    if (drag && drag.id === e.pointerId) {
      transmit();
      drag = null;
      scheduleSave();
    }
  });
}
function task(title, detail = "") {
  if (!ui.state.task) abortTask = false;
  ui.set({ task: { title, detail } });
}
function stopTask() {
  abortTask = true;
}
function checkAbort() {
  if (abortTask) throw Error("Bekor qilindi");
}
async function loadWriter() {
  if (!window.PDFLib)
    await new Promise((ok, no) => {
      const s = el("script");
      s.src = res("pdf-lib.min.js");
      s.onload = ok;
      s.onerror = () => no(Error("PDF moduli ochilmadi"));
      document.head.append(s);
    });
  return window.PDFLib;
}
// Cuts single pages out of a PDF. Null when that is not possible or not worth it.
async function pageCutter(file) {
  if (file.size > 150 * 1024 ** 2) return null;
  try {
    const { PDFDocument } = await loadWriter();
    const book = await PDFDocument.load(await file.arrayBuffer(), {
      updateMetadata: false,
    });
    return async (i) => {
      try {
        const one = await PDFDocument.create();
        one.addPage((await one.copyPages(book, [i]))[0]);
        const bytes = await one.save();
        return bytes.length <= 3 * 1024 ** 2
          ? new Blob([bytes], { type: "application/pdf" })
          : null;
      } catch {
        return null;
      }
    };
  } catch {
    return null; // Encrypted or unusual.
  }
}
async function readPDF(file, put) {
  const doc = await openPDF(await file.arrayBuffer());
  try {
    const cutPage = await pageCutter(file);
    for (let i = 1; i <= doc.numPages; i++) {
      checkAbort();
      task("PDF ochilmoqda", file.name + " · " + i + " / " + doc.numPages);
      const p = await doc.getPage(i),
        v = p.getViewport({ scale: 1 }),
        single = await cutPage?.(i - 1),
        // Without its own PDF the page needs a larger picture to stay readable.
        side = single ? 2400 : 3800,
        vp = p.getViewport({ scale: side / Math.max(v.width, v.height) });
      const c = canvas(vp.width, vp.height);
      await p.render({ canvasContext: c.getContext("2d"), viewport: vp })
        .promise;
      const png = single
        ? await new Promise((resolve) => c.toBlob(resolve, "image/png"))
        : null;
      const image =
        png && png.size <= 1600 * 1024 ? png : await jpeg(c, single ? 0.92 : 0.86);
      put(image, c.width, c.height, file.name + " · " + i, false, single);
      c.width = c.height = 1;
      p.cleanup();
    }
  } finally {
    await doc.destroy();
  }
}
function placePages(items, where) {
  const empty =
    items[0]?.aid &&
    blankBook();
  const at = empty
    ? 0
    : where === "end"
      ? pages.length
      : selected + (where === "after" ? 1 : 0);
  pages.splice(at, empty ? 1 : 0, ...items);
  selected = at;
  changePage(at);
  save();
}
async function importFiles(files, where) {
  if (!files.length) return;
  const list = [],
    added = [];
  function put(blob, w, h, name, isModel = false, single = null) {
    const key = assetID();
    added.push([key, blob]);
    list.push({
      aid: key,
      name,
      h: Math.max(1, Math.round((1600 * h) / w)),
      model: isModel,
      grid: false,
      ink: [],
      px: Math.round(w),
    });
    if (single) {
      const pdf = assetID();
      added.push([pdf, single]);
      list.at(-1).pdf = pdf;
    }
  }
  try {
    await restored;
    task("Fayllar ochilmoqda");
    for (const f of files) {
      checkAbort();
      task("Fayllar ochilmoqda", f.name);
      if (/\.pdf$/i.test(f.name)) await readPDF(f, put);
      else if (/\.glb$/i.test(f.name)) {
        if (f.size > 30 * 1024 ** 2) throw Error("GLB hajmi 30 MB dan katta");
        const bytes = await f.arrayBuffer();
        if (new DataView(bytes).getUint32(0, true) !== 0x46546c67)
          throw Error("GLB formati noto‘g‘ri");
        put(
          new Blob([bytes], { type: "model/gltf-binary" }),
          1600,
          900,
          f.name,
          true,
        );
      } else if (/\.(png|jpe?g|webp)$/i.test(f.name)) {
        const { blob, w, h } = await shrinkPicture(f, 2600);
        put(blob, w, h, f.name);
      } else throw Error("Fayl turi qo‘llanmaydi");
    }
    checkAbort();
    if (!list.length) throw Error("Sahifalar yo‘q");
    for (const [k, file] of added) assets.set(k, file);
    placePages(list, where);
    toast(list.length + " ta sahifa qo‘shildi");
  } catch (e) {
    ui.set({ task: null });
    if (!abortTask)
      ui.tell(
        "Fayl qo‘shilmadi",
        e.name === "PasswordException" ? "Parolsiz PDF tanlang" : e.message,
      );
  } finally {
    ui.set({ task: null });
  }
}
// A small picture of a page for the list of pages. Returns a function that frees it.
function thumbnail(node, a) {
  let url = null;
  node.replaceChildren();
  if (assets.has(a.aid) && !a.model) {
    const img = el("img");
    img.loading = "lazy";
    img.src = url = URL.createObjectURL(assets.get(a.aid));
    node.append(img);
  }
  const svg = svgNode("svg", { viewBox: "0 0 1600 " + (a.h || 900) }),
    paper = svgNode("g", {});
  drawPaper(a, paper);
  svg.append(paper);
  drawSolids(a, svg);
  a.ink.forEach((s) => shape(s, svg));
  node.append(svg);
  return () => url && URL.revokeObjectURL(url);
}
function rearrange(next) {
  const current = parent();
  next();
  changePage(Math.max(0, pages.indexOf(current)));
  ui.set({ pagesChanged: ui.state.pagesChanged + 1 });
}
function movePage(from, to) {
  if (from !== to && to >= 0 && to < pages.length)
    rearrange(() => pages.splice(to, 0, ...pages.splice(from, 1)));
}
function copyPage(i) {
  rearrange(() => pages.splice(i + 1, 0, cloneWithSheets(pages[i])));
}
async function deletePage(i) {
  if (
    !(await ui.ask({
      title: i + 1 + "-varaq o‘chirilsinmi?",
      yes: "O‘chirish",
      danger: true,
    }))
  )
    return false;
  rearrange(() => {
    pages.splice(i, 1);
    if (!pages.length) pages = [blank()];
  });
  return true;
}
// Where new pages go is told by ui.state.place, counted from page i.
function insertBlank(i) {
  selected = i;
  placePages([blank()], ui.state.place);
  ui.set({ pagesChanged: ui.state.pagesChanged + 1 });
}
function openOrganizer() {
  finishSolid();
  closeSheet();
  ui.open("organizer");
}
let onPage = false;
// From the toolbar a picture goes onto the open page or solution.
function pickFiles(page, i = pageNo) {
  onPage = page;
  selected = i;
  if (page) ui.set({ place: "end" });
  $("#file").click();
}
function setupNotebook() {
  restored = restore();
  setupNavigation();
  $("#file").onchange = (e) => {
    let files = [...e.target.files];
    e.target.value = "";
    if (onPage) {
      const isPicture = (f) => /\.(png|jpe?g|webp)$/i.test(f.name);
      insertPictures(files.filter(isPicture));
      files = files.filter((f) => !isPicture(f));
      if (files.length) closeSheet();
    }
    ui.close("organizer");
    if (files.length) importFiles(files, ui.state.place);
  };
}
async function exportPDF() {
  task("PDF tayyorlanmoqda");
  try {
    const { PDFDocument, rgb, LineCapStyle } = await loadWriter();
    const doc = await PDFDocument.create();
    let modelModule;
    for (const [i, a] of pages.entries()) {
      checkAbort();
      task("PDF tayyorlanmoqda", i + 1 + " / " + pages.length);
      const h = a.h || 900,
        scale = 842 / Math.max(1600, h);
      const sheet = doc.addPage([1600 * scale, h * scale]);
      const file = assets.get(a.aid);
      if (a.aid && !file) throw Error(i + 1 + "-sahifa topilmadi");
      if (file) {
        let data = file;
        if (a.model) {
          modelModule ??= await import(res("model.mjs"));
          const scene = await modelModule.load(file);
          try {
            scene.draw(a.pose);
            data = await jpeg(scene.canvas);
          } finally {
            scene.dispose();
            applyPose();
          }
        }
        const pic =
          data.type === "image/png"
            ? await doc.embedPng(await data.arrayBuffer())
            : await doc.embedJpg(await data.arrayBuffer());
        sheet.drawImage(pic, {
          x: 0,
          y: 0,
          width: 1600 * scale,
          height: h * scale,
        });
      }
      if (a.tone && !a.aid)
        sheet.drawRectangle({
          x: 0,
          y: 0,
          width: 1600 * scale,
          height: h * scale,
          color: rgb(...a.tone.slice(1).match(/../g).map((x) => parseInt(x, 16) / 255)),
        });
      if (a.grid && !a.aid) exportPaper(a, sheet, scale, h);
      if (a.solids?.length) exportSolids(a, sheet, scale, h);
      for (const s of a.ink) {
        // Instruments are not part of the notes.
        if (s.k === "ruler" || s.k === "protractor") continue;
        if (["img", "text", "graph", ...FIGURE_PICTURES].includes(s.k)) {
          // On a dark sheet the picture is drawn in chalk and without white rims.
          const chalk = darkTone(a.tone) && !a.aid && FIGURE_PICTURES.includes(s.k),
            data = await objectImage(chalk && s.c === BLACK_INK ? { ...s, c: CHALK } : s, a.aid ? "" : a.tone);
          if (!data) continue;
          let [x, y, u, v] = FIGURE_PICTURES.includes(s.k) ? figureBox(s) : s.p;
          if (s.g?.min) [u, v] = [x + (s.g.size?.[0] || 600), y + (s.g.size?.[1] || 450)];
          sheet.drawImage(
            data.type === "image/png"
              ? await doc.embedPng(await data.arrayBuffer())
              : await doc.embedJpg(await data.arrayBuffer()),
            {
              x: Math.min(x, u) * scale,
              y: (h - Math.max(y, v)) * scale,
              width: Math.abs(u - x) * scale,
              height: Math.abs(v - y) * scale,
            },
          );
          continue;
        }
        const color = rgb(
          ...(darkTone(a.tone) && !a.aid && s.c === BLACK_INK ? CHALK : s.c)
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16) / 255),
        );
        const scratch = document.createDocumentFragment(),
          node = shape(s, scratch);
        const dash = s.d ? { borderDashArray: dashes(s).map((n) => n * scale) } : {};
        if (s.k === "len") {
          const { text, at } = lengthMark(s),
            size = s.w * 5.5;
          sheet.drawText(text, { x: (at[0] - size * 0.28 * text.length) * scale, y: (h - at[1] - size * 0.35) * scale, size: size * scale, color });
        } else if (s.k === "tick") {
          sheet.drawSvgPath(node.getAttribute("d"), { x: 0, y: h * scale, scale, borderColor: color, borderWidth: s.w * 0.8 * scale });
        } else if (s.k === "point" || s.k === "angle") {
          const mark = s.k === "angle" ? angleMarks(s) : null,
            text = s.k === "point" ? s.text : mark.text,
            size = s.w * (s.k === "point" ? 6.5 : 5.5),
            label = mark ? null : pointLabel(s),
            [x, y] = mark ? [mark.label[0] - size, mark.label[1] + size * 0.35] : [label.x - (label.left ? size * 0.65 * text.length : 0), label.y];
          if (mark)
            sheet.drawSvgPath("M" + mark.line.map((q) => q.join(" ")).join("L"), {
              x: 0,
              y: h * scale,
              scale,
              borderColor: color,
              borderWidth: s.w * 0.75 * scale,
            });
          else sheet.drawCircle({ x: s.p[0] * scale, y: (h - s.p[1]) * scale, size: s.w * 1.25 * scale, color });
          if (text) sheet.drawText(text, { x: x * scale, y: (h - y) * scale, size: size * scale, color });
        } else if (variablePen(s)) {
          sheet.drawSvgPath(node.getAttribute("d"), {
            x: 0,
            y: h * scale,
            scale,
            color,
          });
        } else if (s.k === "circle") {
          const round = node.tagName === "g" ? node.querySelector("circle") : node,
            get = (k) => Number(round.getAttribute(k));
          if (s.r) sheet.drawCircle({ x: get("cx") * scale, y: (h - get("cy")) * scale, size: s.w * 0.9 * scale, color });
          sheet.drawCircle({
            x: get("cx") * scale,
            y: (h - get("cy")) * scale,
            size: get("r") * scale,
            borderWidth: s.w * scale,
            borderColor: color,
            ...dash,
          });
        } else {
          if (s.e && s.k === "line")
            sheet.drawSvgPath(lineEnds(s), { x: 0, y: h * scale, scale, borderColor: color, borderWidth: s.w * scale });
          if (s.t)
            sheet.drawSvgPath(figureMarks(s), { x: 0, y: h * scale, scale, borderColor: color, borderWidth: s.w * 0.75 * scale });
          if (s.r) {
            const marks = constructionMarks(s),
              pen = { x: 0, y: h * scale, scale, borderColor: color };
            sheet.drawSvgPath(marks.solid, { ...pen, borderWidth: s.w * 0.75 * scale });
            if (marks.dashed)
              sheet.drawSvgPath(marks.dashed, { ...pen, borderWidth: s.w * 0.6 * scale, borderDashArray: [s.w * 2 * scale, s.w * 2.5 * scale] });
          }
          sheet.drawSvgPath(node.tagName === "g" ? node.querySelector("path").getAttribute("d") : node.getAttribute("d"), {
            x: 0,
            y: h * scale,
            scale,
            borderColor: color,
            borderWidth: s.w * scale,
            borderOpacity: s.k === "marker" ? 0.32 : 1,
            borderLineCap: LineCapStyle.Round,
            ...dash,
          });
        }
      }
      await new Promise((r) => setTimeout(r, 0));
    }
    checkAbort();
    const out = new Blob([await doc.save()], { type: "application/pdf" });
    checkAbort();
    const anchor = el("a");
    anchor.download = "SmartBoard-daftar.pdf";
    anchor.href = URL.createObjectURL(out);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
    if (pages.some((a) => a.notes?.length))
      toast(
        "PDF tayyor. Yechim varaqlari unga kirmaydi: ular tizimda, havola orqali ochiladi.",
      );
  } catch (e) {
    ui.set({ task: null });
    if (!abortTask) ui.tell("PDF tayyorlanmadi", e.message);
  } finally {
    ui.set({ task: null });
  }
}
async function graphPicture(s) {
  if (s.g.min) {
    const [x, y] = s.p,
      [wide, tall] = s.g.size || [600, 450],
      { min, size, ...g } = s.g;
    s = { ...s, p: [x, y, x + wide, y + tall], g };
  }
  const [x, y, u, v] = s.p,
    wide = Math.abs(u - x),
    tall = Math.abs(v - y),
    k = Math.min(2, 4000 / Math.max(wide, tall)),
    svg = svgNode("svg", {
      viewBox: [Math.min(x, u), Math.min(y, v), wide, tall].join(" "),
      width: Math.ceil(wide * k),
      height: Math.ceil(tall * k),
    });
  graphShape(s, svg);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  const c = canvas(Math.ceil(wide * k), Math.ceil(tall * k));
  c.getContext("2d").drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
function exportPaper(a, sheet, scale, h) {
  const { rgb, StandardFonts } = window.PDFLib;
  const dark = darkTone(a.tone),
    faint = dark ? { color: rgb(1, 1, 1), opacity: 0.14 } : {};
  const ink = { color: rgb(0.8, 0.85, 0.93), thickness: 0.5, ...faint };
  const line = (x, y, u, v, style = ink) =>
    sheet.drawLine({
      ...style,
      start: { x: x * scale, y: (h - y) * scale },
      end: { x: u * scale, y: (h - v) * scale },
    });
  if (a.grid === "dots") {
    for (let y = 20; y < h; y += 40)
      for (let x = 20; x < 1600; x += 40)
        sheet.drawCircle({
          x: x * scale,
          y: (h - y) * scale,
          size: 2.6 * scale,
          color: rgb(0.7, 0.76, 0.86),
          ...(dark ? { color: rgb(1, 1, 1), opacity: 0.35 } : {}),
        });
    return;
  }
  if (a.grid === "lines") {
    for (let y = 60; y < h; y += 60) line(0, y, 1600, y);
    return;
  }
  for (let x = 0; x < 1600; x += 40) line(x, 0, x, h);
  for (let y = 0; y < h; y += 40) line(0, y, 1600, y);
  if (a.grid !== "axes") return;
  const { lines, numbers } = axesOf(h),
    axis = { color: dark ? rgb(0.76, 0.8, 0.88) : rgb(0.35, 0.42, 0.55), thickness: 2.5 * scale },
    font = sheet.doc.embedStandardFont(StandardFonts.Helvetica);
  for (const l of lines) line(...l, axis);
  for (const [x, y, raw] of numbers) {
    const text = raw.replace("−", "-"),
      size = 21 * scale;
    sheet.drawText(text, {
      x: x * scale - font.widthOfTextAtSize(text, size) / 2,
      y: (h - y) * scale,
      size,
      font,
      color: axis.color,
    });
  }
}
// The standard PDF fonts lack Uzbek and Cyrillic letters, so text goes in as a picture.
// A number line or unit circle goes into the PDF as a picture: its signs need no PDF font.
const FIGURE_PICTURES = ["axis", "unit", "sector", "arc", "ngon", "chart"];
async function figurePicture(s, tone) {
  const [x, y, u, v] = figureBox(s),
    k = Math.min(2, 4000 / Math.max(u - x, v - y)),
    svg = svgNode("svg", { viewBox: [x, y, u - x, v - y].join(" "), width: Math.ceil((u - x) * k), height: Math.ceil((v - y) * k) });
  shape(s, svg);
  // The white rims that keep the writing readable take the colour of the sheet.
  if (tone) for (const n of svg.querySelectorAll('[stroke="white"]')) n.setAttribute("stroke", tone);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  // A clear canvas: the paper of the page shows through.
  const c = el("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d").drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
async function objectImage(s, tone) {
  if (s.k === "img") return assets.get(s.aid);
  if (s.k === "graph") return graphPicture(s);
  if (FIGURE_PICTURES.includes(s.k)) return figurePicture(s, tone);
  const [x, y, u, v] = s.p,
    k = Math.min(4, 4000 / Math.max(u - x, v - y)),
    c = el("canvas"),
    g = c.getContext("2d");
  c.width = Math.ceil((u - x) * k);
  c.height = Math.ceil((v - y) * k);
  g.scale(k, k);
  g.fillStyle = s.c;
  g.font = s.w + "px " + TEXT_FONT;
  s.text
    .split("\n")
    .forEach((t, i) => g.fillText(t, 0, s.w * (0.95 + i * TEXT_LINE)));
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
