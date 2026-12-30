"use strict";
// Typed text and pictures on a page. Both are stored as strokes.
const pictureURLs = new Map(),
  pictureJobs = new Set();
function fillPicture(node, id) {
  const url = pictureURLs.get(id);
  if (url) node.setAttribute("href", url);
  else loadPicture(id);
}
async function loadPicture(id) {
  if (pictureJobs.has(id)) return;
  pictureJobs.add(id);
  try {
    const blob = await fetchFile(id);
    if (!blob) return;
    if (!pictureURLs.has(id)) pictureURLs.set(id, URL.createObjectURL(blob));
    for (const n of document.querySelectorAll('image[data-aid="' + id + '"]'))
      n.setAttribute("href", pictureURLs.get(id));
  } catch {
  } finally {
    pictureJobs.delete(id);
  }
}
// One address per page picture: the browser shows a picture it has already read at once,
// so changing pages does not flash white.
function pageURL(id) {
  if (!pictureURLs.has(id)) pictureURLs.set(id, URL.createObjectURL(assets.get(id)));
  return pictureURLs.get(id);
}
function dropPicture(id) {
  if (!pictureURLs.has(id)) return;
  URL.revokeObjectURL(pictureURLs.get(id));
  pictureURLs.delete(id);
}
// Files a page needs, most important first.
function fileIDs(a) {
  const ids = [a.aid];
  for (const s of a.ink) if (s.k === "img") ids.push(s.aid);
  ids.push(a.pdf);
  return [...new Set(ids.filter(Boolean))];
}
async function shrinkPicture(file, side) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const c = canvas(
    Math.max(1, bitmap.width * k),
    Math.max(1, bitmap.height * k),
  );
  c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return { blob: await jpeg(c), w: c.width, h: c.height };
}
// The part of the page that the teacher sees, in page units.
function seen() {
  const r = board.getBoundingClientRect(),
    f = stage.getBoundingClientRect();
  const a = localPoint(Math.max(r.left, f.left), Math.max(r.top, f.top)),
    b = localPoint(Math.min(r.right, f.right), Math.min(r.bottom, f.bottom));
  return [a.x, a.y, b.x, b.y];
}
async function insertPictures(files) {
  for (const f of files) {
    try {
      const { blob, w, h } = await shrinkPicture(f, 2000),
        id = assetID(),
        [x, y, X, Y] = seen();
      const k = Math.min((0.55 * (X - x)) / w, (0.6 * (Y - y)) / h),
        dx = (w * k) / 2,
        dy = (h * k) / 2,
        cx = (x + X) / 2,
        cy = (y + Y) / 2;
      assets.set(id, blob);
      setTool("lasso");
      addStrokes([
        {
          k: "img",
          aid: id,
          c: "#182c50",
          w: 1,
          p: [cx - dx, cy - dy, cx + dx, cy + dy].map(round2),
        },
      ]);
      uploadFiles(page());
    } catch {
      toast("Rasm ochilmadi: " + (f.name || ""));
    }
  }
}

// Text
let typing = null;
const ruler = el("canvas").getContext("2d");
function textCorners(text, x, y, w) {
  const lines = text.split("\n");
  ruler.font = "100px " + TEXT_FONT;
  const wide = Math.max(...lines.map((l) => ruler.measureText(l).width));
  return [
    x,
    y,
    x + Math.max(w / 2, (wide * w) / 100),
    y + lines.length * w * TEXT_LINE,
  ].map(round2);
}
function openText(x, y) {
  const old = page().ink.findLast((s) => s.k === "text" && covers(s, [x, y]));
  const size = old ? old.w : strokeWidth();
  typing = {
    id: old?.id,
    page: page(),
    c: old ? old.c : color,
    w: size,
    x: old ? old.p[0] : x,
    y: old ? old.p[1] : Math.max(0, y - size * 0.7),
  };
  const box = $("#textBox");
  box.value = old?.text || "";
  box.hidden = false;
  box.style.color = typing.c;
  placeText();
  // Not inside the pointer event: the browser would take the focus away again.
  setTimeout(() => typing && box.focus(), 0);
}
function placeText() {
  if (!typing) return;
  const box = $("#textBox"),
    [vx, vy] = visible(page()),
    unit = px(1),
    [x, y, u, v] = textCorners(
      box.value || "Matn yozing",
      typing.x,
      typing.y,
      typing.w,
    );
  Object.assign(box.style, {
    left: (x - vx) / unit + "px",
    top: (y - vy) / unit + "px",
    fontSize: typing.w / unit + "px",
    width: (u - x) / unit + typing.w / unit + "px",
    height: (v - y) / unit + 4 + "px",
  });
}
function commitText() {
  const t = typing;
  if (!t) return;
  typing = null;
  const box = $("#textBox"),
    text = box.value.replace(/\s+$/, "").slice(0, 4000);
  box.hidden = true;
  box.value = "";
  if (t.page !== page()) return;
  const i = page().ink.findIndex((s) => t.id && s.id === t.id);
  if (i < 0 ? !text : page().ink[i].text === text) return;
  const before = snapshot();
  remember();
  const s = {
    id: strokeID(),
    k: "text",
    text,
    c: t.c,
    w: t.w,
    p: textCorners(text || " ", t.x, t.y, t.w),
  };
  if (i >= 0) replaceStroke(i, text ? [s] : []);
  else {
    page().ink.push(s);
    shape(s, $("#strokes"));
  }
  finishEdit(before);
  growSheet();
}
function setupObjects() {
  if (pupil) return;
  const box = $("#textBox");
  box.oninput = placeText;
  box.onblur = commitText;
  box.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") box.blur();
  };
  window.addEventListener("paste", (e) => {
    if (
      teacherPreview ||
      ui.busy() ||
      e.target.matches?.("input,select,textarea")
    )
      return;
    const files = [...(e.clipboardData?.files || [])].filter((f) =>
      f.type.startsWith("image/"),
    );
    e.preventDefault();
    if (files.length) insertPictures(files);
    else pastePicked();
  });
}
