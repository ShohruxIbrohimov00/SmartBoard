"use strict";
const assets = new Map(),
  uploaded = new Set(),
  requesting = new Map();
let db,
  restored,
  readyToSave = false,
  model = null,
  loadId = 0,
  activeKey = null,
  activeImage = null,
  turning = false,
  moving = false,
  selected = 0,
  abortTask = false;
const res = (name) => window.bundled?.[name] || "/web/vendor/" + name;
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
      const keys = [...new Set(saved.pages.map((a) => a.aid).filter(Boolean))];
      const files = db.transaction("book").objectStore("book");
      await Promise.all(
        keys.map(async (k) => {
          const file = await waitRequest(files.get(k));
          if (file) assets.set(k, file);
        }),
      );
      pages = saved.pages;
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
  const keys = new Set(pages.map((a) => a.aid).filter(Boolean));
  const tx = db.transaction("book", "readwrite"),
    store = tx.objectStore("book");
  store.put({ pages, pageNo, cloud }, "current");
  const changed = [];
  for (const [k, blob] of assets) {
    if (!keys.has(k)) {
      store.delete(k);
      assets.delete(k);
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
async function uploadAsset(a) {
  const id = a.aid,
    r = room;
  if (!id || pupil || !r || uploaded.has(id) || !assets.has(id)) return;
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
async function downloadAsset(a) {
  if (requesting.has(a.aid)) return requesting.get(a.aid);
  const promise = fetchPage(a);
  requesting.set(a.aid, promise);
  try {
    return await promise;
  } finally {
    requesting.delete(a.aid);
  }
}
async function fetchPage(a) {
  const id = a.aid;
  if (assets.has(id)) return assets.get(id);
  if (!pupil || !room) throw Error("Fayl topilmadi");
  for (let i = 0; i < 8; i++) {
    if (page().aid !== id) return null;
    const r = await fetch("/asset/" + room.rid + "/" + id, { priority: "low" });
    if (r.status === 200) {
      const blob = await r.blob();
      assets.set(id, blob);
      if (assets.size > 6) assets.delete(assets.keys().next().value);
      return blob;
    }
    await new Promise((r) => setTimeout(r, Math.min(4000, 500 * (i + 1))));
  }
  throw Error("Fayl kutilmoqda…");
}
function applyView() {
  const a = page(),
    [z, x, y] = a.view || [1, 0.5, 0.5],
    h = a.h || 900;
  const vb = [(1600 - 1600 / z) * x, (h - h / z) * y, 1600 / z, h / z];
  $("#board").setAttribute("viewBox", vb.join(" "));
  $("#model").style.transform =
    "translate(" +
    -100 * (z - 1) * x +
    "%," +
    -100 * (z - 1) * y +
    "%) scale(" +
    z +
    ")";
  if (picked) drawPicked();
  $("#zoom").textContent = Math.round(z * 100) + "%";
  $("#less").disabled = z <= 1;
  $("#moreZoom").disabled = z >= 5;
  $("#pan").disabled = z <= 1;
  if (z <= 1) moving = false;
  modeUI();
}
function modeUI() {
  $("#orbit").hidden = !page().model;
  $("#orbit").classList.toggle("active", turning);
  $("#pan").classList.toggle("active", moving);
  $("#board").style.cursor = pupil
    ? "auto"
    : moving || turning
      ? "grab"
      : "crosshair";
}
function applyPose() {
  if (model) model.draw(page().pose);
}
function setZoom(z) {
  const a = page();
  a.view = [clamp(z, 1, 5), ...(a.view || [1, 0.5, 0.5]).slice(1)];
  applyView();
  send({ t: "view", aid: a.aid, view: a.view });
  scheduleSave();
}
function busy(text) {
  $("#busy").textContent = text;
  $("#busy").hidden = !text;
}
async function showMedia(a) {
  const id = ++loadId,
    svg = $("#board"),
    h = a.h || 900;
  svg.dataset.ratio = 1600 / h;
  svg
    .querySelectorAll(":scope>rect, #picture")
    .forEach((n) => n.setAttribute("height", h));
  svg
    .querySelector(":scope>rect")
    .setAttribute("fill", a.model ? "transparent" : "white");
  turning = false;
  moving = false;
  applyView();
  fit();
  if (!a.model && a.aid && activeImage && activeKey === a.aid) return;
  model?.dispose();
  model = null;
  $("#model").replaceChildren();
  $("#model").hidden = !a.model;
  $("#picture").removeAttribute("href");
  if (activeImage) {
    URL.revokeObjectURL(activeImage);
    activeImage = null;
  }
  busy("");
  if (!a.aid) return;
  busy("Yuklanmoqda…");
  try {
    const file = await downloadAsset(a);
    if (id !== loadId || !file) return;
    if (a.model) {
      const loaded = await (await import(res("model.mjs"))).load(file);
      if (id !== loadId) {
        loaded.dispose();
        return;
      }
      model = loaded;
      $("#model").append(loaded.canvas);
      applyPose();
      if (!pupil) {
        turning = true;
        modeUI();
      }
    } else {
      activeKey = a.aid;
      activeImage = URL.createObjectURL(file);
      $("#picture").setAttribute("href", activeImage);
    }
    busy("");
  } catch (e) {
    if (id === loadId)
      busy(
        a.model ? "3D model ochilmadi. WebGL 2 va oddiy GLB kerak." : e.message,
      );
  }
}
function setupNavigation() {
  $("#less").onclick = () => setZoom((page().view?.[0] || 1) / 1.35);
  $("#moreZoom").onclick = () => setZoom((page().view?.[0] || 1) * 1.35);
  $("#zoom").onclick = () => setZoom(1);
  $("#pan").onclick = () => {
    moving = !moving;
    turning = false;
    modeUI();
  };
  $("#orbit").onclick = () => {
    turning = !turning;
    moving = false;
    modeUI();
  };
  $("#pens").addEventListener("click", () => {
    moving = false;
    turning = false;
    modeUI();
  });
  let drag,
    last = 0;
  const svg = $("#board");
  const transmit = () => {
    const a = page();
    if (drag.kind === "pose") send({ t: "pose", pose: a.pose, aid: a.aid });
    else send({ t: "view", view: a.view, aid: a.aid });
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
      origin: page()[kind] || [0.18, -0.32, 1],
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
      page().view = [
        i,
        clamp(j - dx / (i - 1), 0, 1),
        clamp(k - dy / (i - 1), 0, 1),
      ];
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
function task(title, progress) {
  $("#taskTitle").textContent = title;
  $("#detail").textContent = progress || "";
  if (!$("#progress").open) {
    abortTask = false;
    $("#progress").showModal();
  }
  $("#loader").removeAttribute("value");
}
function checkAbort() {
  if (abortTask) throw Error("Bekor qilindi");
}
function jpeg(c) {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Rasmni tayyorlab bo‘lmadi"))),
      "image/jpeg",
      0.92,
    ),
  );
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
let pdfEngine;
async function readPDF(file, put) {
  if (!pdfEngine) {
    pdfEngine = await import(res("pdf.min.mjs"));
    pdfEngine.GlobalWorkerOptions.workerSrc = res("pdf.worker.min.mjs");
  }
  const doc = await pdfEngine.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useSystemFonts: true,
    stopAtErrors: false,
  }).promise;
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      checkAbort();
      task("PDF ochilmoqda", file.name + " · " + i + " / " + doc.numPages);
      const p = await doc.getPage(i),
        v = p.getViewport({ scale: 1 }),
        vp = p.getViewport({ scale: 2400 / Math.max(v.width, v.height) });
      const c = canvas(vp.width, vp.height);
      await p.render({ canvasContext: c.getContext("2d"), viewport: vp })
        .promise;
      const png = await new Promise((resolve) =>
        c.toBlob(resolve, "image/png"),
      );
      const image = png && png.size <= 1600 * 1024 ? png : await jpeg(c);
      put(image, c.width, c.height, file.name + " · " + i);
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
    pages.length === 1 &&
    !page().aid &&
    !page().ink.length &&
    !page().solids?.length;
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
  function put(blob, w, h, name, isModel = false) {
    const key = assetID();
    added.push([key, blob]);
    list.push({
      aid: key,
      name,
      h: Math.max(1, Math.round((1600 * h) / w)),
      model: isModel,
      grid: false,
      ink: [],
    });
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
        const bitmap = await createImageBitmap(f);
        const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
        const c = canvas(
          Math.max(1, bitmap.width * scale),
          Math.max(1, bitmap.height * scale),
        );
        c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
        bitmap.close();
        put(await jpeg(c), c.width, c.height, f.name);
      } else throw Error("Fayl turi qo‘llanmaydi");
    }
    checkAbort();
    if (!list.length) throw Error("Sahifalar yo‘q");
    for (const [k, file] of added) assets.set(k, file);
    placePages(list, where);
    toast(list.length + " ta sahifa qo‘shildi");
  } catch (e) {
    alert(
      "Import · " +
        (e.name === "PasswordException" ? "Parolsiz PDF tanlang" : e.message),
    );
  } finally {
    $("#progress").close();
  }
}
let urls = [];
function release() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
}
function chooseSheet(i) {
  selected = i;
  [...$("#sheetList").children].forEach((n, j) =>
    n.setAttribute("aria-pressed", String(i === j)),
  );
  $("#backPage").disabled = i === 0;
  $("#forwardPage").disabled = i === pages.length - 1;
  $("#total").textContent = i + 1 + " / " + pages.length;
  $("#sheetList").children[i]?.scrollIntoView({ block: "nearest" });
}
function thumbnails() {
  const list = $("#sheetList");
  release();
  list.replaceChildren();
  pages.forEach((a, i) => {
    const b = el("button"),
      label = el("span"),
      wrap = el("div");
    const scale = 1600 / (a.h || 900);
    wrap.style.aspectRatio = String(scale);
    wrap.className = "mini" + (a.grid ? " squared" : "");
    if (a.model) wrap.textContent = "3D";
    else if (assets.has(a.aid)) {
      const img = el("img");
      img.loading = "lazy";
      img.src = URL.createObjectURL(assets.get(a.aid));
      urls.push(img.src);
      wrap.append(img);
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 1600 " + (a.h || 900));
    drawSolids(a, svg);
    a.ink.forEach((s) => shape(s, svg));
    wrap.append(svg);
    label.textContent = i + 1 + " · " + (a.name || "Varaq");
    b.title = label.textContent;
    b.append(wrap, label);
    b.onclick = () => chooseSheet(i);
    b.ondblclick = () => $("#openPage").click();
    b.draggable = true;
    b.ondragstart = (e) => {
      chooseSheet(i);
      e.dataTransfer.setData("text/plain", String(i));
    };
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      e.preventDefault();
      moveTo(i);
    };
    list.append(b);
  });
  chooseSheet(selected);
}
function rearrange(next) {
  const current = page();
  next();
  changePage(Math.max(0, pages.indexOf(current)));
  thumbnails();
}
function moveTo(n) {
  if (n >= 0 && n < pages.length)
    rearrange(() => {
      pages.splice(n, 0, ...pages.splice(selected, 1));
      selected = n;
    });
}
function setupNotebook() {
  restored = restore();
  setupNavigation();
  $("#abort").onclick = () => (abortTask = true);
  $("#progress").oncancel = (e) => {
    e.preventDefault();
    abortTask = true;
  };
  $("#book").onclick = () => {
    selected = pageNo;
    $("#organizer").showModal();
    thumbnails();
  };
  $("#organizer").onclose = release;
  $("#closeBook").onclick = () => $("#organizer").close();
  $("#openPage").onclick = () => {
    changePage(selected);
    $("#organizer").close();
  };
  $("#backPage").onclick = () => moveTo(selected - 1);
  $("#forwardPage").onclick = () => moveTo(selected + 1);
  $("#duplicate").onclick = () =>
    rearrange(() =>
      pages.splice(selected + 1, 0, structuredClone(pages[selected++])),
    );
  $("#removePage").onclick = () => {
    if (confirm("Tanlangan sahifa o‘chirilsinmi?"))
      rearrange(() => {
        pages.splice(selected, 1);
        if (!pages.length) pages = [blank()];
        selected = Math.min(selected, pages.length - 1);
      });
  };
  $("#insertBlank").onclick = () => {
    placePages([blank()], $("#place").value);
    thumbnails();
  };
  $("#importBtn").onclick = () => $("#file").click();
  $("#addImage").onclick = () => {
    selected = pageNo;
    $("#place").value = "end";
    $("#file").click();
  };
  $("#file").onchange = (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    $("#organizer").close();
    importFiles(files, $("#place").value);
  };
  $("#print").onclick = $("#export").onclick = () => {
    $("#organizer").close();
    $("#menu").close();
    exportPDF();
  };
}
async function exportPDF() {
  task("PDF tayyorlanmoqda");
  try {
    if (!window.PDFLib)
      await new Promise((ok, no) => {
        const s = el("script");
        s.src = res("pdf-lib.min.js");
        s.onload = ok;
        s.onerror = () => no(Error("PDF moduli ochilmadi"));
        document.head.append(s);
      });
    const { PDFDocument, rgb, LineCapStyle } = window.PDFLib;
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
      if (a.grid) {
        const grid = { color: rgb(0.8, 0.85, 0.93), thickness: 0.5 };
        for (let x = 0; x < 1600; x += 40)
          sheet.drawLine({
            ...grid,
            start: { x: x * scale, y: 0 },
            end: { x: x * scale, y: h * scale },
          });
        for (let y = h; y > 0; y -= 40)
          sheet.drawLine({
            ...grid,
            start: { x: 0, y: y * scale },
            end: { x: 1600 * scale, y: y * scale },
          });
      }
      if (a.solids?.length) exportSolids(a, sheet, scale, h);
      for (const s of a.ink) {
        const color = rgb(
          ...s.c
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16) / 255),
        );
        const scratch = document.createDocumentFragment(),
          node = shape(s, scratch);
        if (variablePen(s)) {
          sheet.drawSvgPath(node.getAttribute("d"), {
            x: 0,
            y: h * scale,
            scale,
            color,
          });
        } else if (s.k === "circle") {
          const get = (k) => Number(node.getAttribute(k));
          sheet.drawCircle({
            x: get("cx") * scale,
            y: (h - get("cy")) * scale,
            size: get("r") * scale,
            borderWidth: s.w * scale,
            borderColor: color,
          });
        } else {
          sheet.drawSvgPath(node.getAttribute("d"), {
            x: 0,
            y: h * scale,
            scale,
            borderColor: color,
            borderWidth: s.w * scale,
            borderOpacity: s.k === "marker" ? 0.32 : 1,
            borderLineCap: LineCapStyle.Round,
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
  } catch (e) {
    alert("PDF · " + e.message);
  } finally {
    $("#progress").close();
  }
}
