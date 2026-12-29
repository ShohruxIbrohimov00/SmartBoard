"use strict";
// One editable SVG, positioned over the active sheet. Nearby sheets use static
// SVGs. No inactive pages or toolbar elements are sent to listeners.
let teacherPreview = false,
  scrollTarget = 0,
  previewFocus = [0, 1],
  savedScroll = 0;
let scroller,
  track,
  stage,
  slots = [],
  seenLayout = "",
  lastFocusAt = 0;
let focusTimer,
  scrollFrame,
  scrollQuiet,
  scrolling = false,
  fingerInk = false;
const neighbours = new Map();
const watching = () => pupil || teacherPreview;
const limit = (n, a, b) => Math.max(a, Math.min(b, n));

function focusRange() {
  if (pupil) return page().focus || [0, 1];
  if (teacherPreview) return previewFocus;
  const s = slots[pageNo];
  if (!s) return [0, 1];
  const t = scroller.scrollTop - s.top;
  const frac = (n) => Math.round(limit(n / s.height, 0, 1) * 10000) / 10000;
  const a = frac(t),
    b = frac(t + scroller.clientHeight);
  return b > a ? [a, b] : [0, 1];
}
function sendFocus() {
  const now = performance.now();
  if (scrolling && now - lastFocusAt < 110) return;
  lastFocusAt = now;
  clearTimeout(focusTimer);
  if (watching() || !online) return;
  send({ t: "focus", n: pageNo, focus: focusRange() });
}
function rectStyle(node, top, height) {
  node.style.top = top + "px";
  node.style.height = height + "px";
}
function placeViewer() {
  const [a, b] = focusRange();
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const ratio = 1600 / (page().h || 900);
  const width = Math.min(w, (h * ratio) / Math.max(0.025, b - a));
  const height = width / ratio;
  const top =
    height <= h
      ? (h - height) / 2
      : limit(h / 2 - ((a + b) * height) / 2, h - height, 0);
  track.style.width = width + "px";
  track.style.height = h + "px";
  if (pupil && phoneScale > 1) transformPhone();
  rectStyle($("#paper"), top, height);
  scroller.scrollTop = 0;
}
function releaseLeaf(i) {
  const item = neighbours.get(i);
  if (!item) return;
  if (item.url) URL.revokeObjectURL(item.url);
  item.node.remove();
  neighbours.delete(i);
}
function clearLeaves() {
  for (const i of neighbours.keys()) releaseLeaf(i);
}
function paintLeaf(i) {
  const a = pages[i],
    s = slots[i];
  const leaf = el("div");
  leaf.className = "leaf";
  leaf.dataset.index = i;
  leaf.setAttribute("aria-hidden", "true");
  rectStyle(leaf, s.top, s.height);
  const content = el("div");
  content.className = "leafContent";
  leaf.append(content);
  const [z, x, y] = a.view || [1, 0.5, 0.5];
  content.style.transform =
    "translate(" +
    -100 * (z - 1) * x +
    "%," +
    -100 * (z - 1) * y +
    "%) scale(" +
    z +
    ")";
  let url;
  if (a.model) {
    const label = el("span");
    label.textContent = "3D · " + (a.name || "Model");
    leaf.append(label);
  } else if (assets.has(a.aid)) {
    const img = el("img");
    img.draggable = false;
    img.alt = "";
    img.decoding = "async";
    img.src = url = URL.createObjectURL(assets.get(a.aid));
    content.append(img);
  }
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 1600 " + (a.h || 900));
  if (a.grid) {
    const pattern = $("#grid").cloneNode(true);
    pattern.id = "leaf-grid-" + i;
    const bg = document.createElementNS(ns, "rect");
    bg.setAttribute("fill", "url(#" + pattern.id + ")");
    bg.setAttribute("width", "100%");
    bg.setAttribute("height", "100%");
    svg.append(pattern, bg);
  }
  drawSolids(a, svg);
  for (const stroke of a.ink) shape(stroke, svg);
  content.append(svg);
  track.append(leaf);
  neighbours.set(i, { node: leaf, url });
}
function findSlot(y) {
  let low = 0,
    high = slots.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1,
      s = slots[mid];
    if (y < s.top + s.height + 6) high = mid;
    else low = mid + 1;
  }
  return low;
}
function drawLeaves() {
  if (watching() || !slots.length) return;
  const n = scroller.clientHeight,
    top = scroller.scrollTop;
  const lo = findSlot(top - n * 0.65),
    hi = findSlot(top + n * 1.65);
  for (const i of neighbours.keys())
    if (i === pageNo || i < lo || i > hi) releaseLeaf(i);
  for (let i = lo; i <= hi; i++)
    if (i !== pageNo && !neighbours.has(i)) paintLeaf(i);
}
function prepareStack() {
  if (watching()) return;
  if (
    slots.length !== pages.length ||
    slots.some(
      (s, i) =>
        (s.source !== pages[i] && i !== pageNo) || s.h !== (pages[i].h || 900),
    )
  ) {
    seenLayout = "";
    clearLeaves();
  }
}
function fit() {
  if (!stage || !stage.clientWidth || !stage.clientHeight) return;
  if (watching()) {
    placeViewer();
    return;
  }
  const w = scroller.clientWidth,
    h = scroller.clientHeight;
  const layout = w + "," + h + "," + pages.length;
  const rebuild = seenLayout !== layout;
  if (rebuild) {
    const old = slots[pageNo],
      fraction = old ? (scroller.scrollTop - old.top) / old.height : 0;
    const width = Math.max(
      1,
      Math.min(w - 12, Math.max(280, ((h - 8) * 16) / 9)),
    );
    let y = 5;
    track.style.width = width + "px";
    clearLeaves();
    slots = pages.map((p, i) => {
      const height = ((p.h || 900) * width) / 1600;
      if (!i) y = Math.max(y, (h - height) / 2);
      const slot = { source: p, h: p.h || 900, top: y, height };
      y += height + 12;
      return slot;
    });
    const last = slots.at(-1);
    track.style.height = y - 12 + Math.max(5, (h - last.height) / 2) + "px";
    seenLayout = layout;
    if (old && scrollTarget === null) {
      const s = slots[pageNo];
      scroller.scrollTop = s.top + fraction * s.height;
    }
  }
  const s = slots[pageNo];
  if (!s) return;
  s.source = page();
  rectStyle($("#paper"), s.top, s.height);
  if (scrollTarget !== null) {
    stopMomentum();
    scroller.scrollTop = s.top - Math.max(5, (h - s.height) / 2);
    scrollTarget = null;
  }

  drawLeaves();
  setFingerUI();
  if (rebuild) {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(sendFocus, 100);
  }
}
function syncScroll() {
  scrollFrame = 0;
  if (watching() || !slots.length || pointer !== null || solidDrag || pinch)
    return;
  const middle = scroller.scrollTop + scroller.clientHeight * 0.5;
  const index = findSlot(middle);
  drawLeaves();
  if (index !== pageNo) {
    if (scrolling) return;
    selectInPlace(index);
  } else sendFocus();
}
function selectInPlace(n) {
  if (n === pageNo || n < 0 || n >= pages.length || pointer !== null) return;
  pageNo = n;
  undo = [];
  redo = [];
  scrollTarget = null;
  sync();
}
function handleScroll() {
  if (watching()) return;
  scrolling = true;
  if (!scrollFrame) scrollFrame = requestAnimationFrame(syncScroll);
  clearTimeout(scrollQuiet);
  scrollQuiet = setTimeout(() => {
    scrolling = false;
    syncScroll();
  }, 80);
}
let glide = 0,
  swipe = null;
function stopMomentum() {
  cancelAnimationFrame(glide);
  glide = 0;
}
function inertia(speed) {
  let last = performance.now();
  function tick(now) {
    const dt = limit(now - last, 1, 32);
    last = now;
    speed *= Math.exp(-dt / 180);
    const old = scroller.scrollTop;
    scroller.scrollTop += speed * dt;
    if (Math.abs(speed) > 0.04 && old !== scroller.scrollTop)
      glide = requestAnimationFrame(tick);
    else glide = 0;
  }
  glide = requestAnimationFrame(tick);
}
function togglePreview() {
  if (solidSelected >= 0) finishSolid();
  if (pupil) return;
  stopMomentum();
  clearTimeout(scrollQuiet);
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  if (!teacherPreview) {
    scrolling = false;
    syncScroll();
    previewFocus = focusRange();
    savedScroll = scroller.scrollTop;
    if (!$("aside").hidden) panelOpen("");
    teacherPreview = true;
    document.body.classList.add("watch");
    placeViewer();
  } else {
    teacherPreview = false;
    document.body.classList.remove("watch");
    seenLayout = "";
    fit();
    scroller.scrollTop = savedScroll;
    drawLeaves();
  }
}
function setupStack() {
  stage = $("#stage");
  scroller = $("#scrollport");
  track = $("#track");
  const ro = new ResizeObserver(fit);
  ro.observe(stage);
  ro.observe(scroller);
  $("#see").onclick = togglePreview;
  installContacts();
  scroller.addEventListener("scroll", handleScroll, { passive: true });
  scroller.addEventListener("wheel", stopMomentum, { passive: true });
  window.addEventListener("keydown", (e) => {
    if (teacherPreview && e.key === "Escape") {
      togglePreview();
      return;
    }
    if (
      pupil ||
      teacherPreview ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input,select,textarea,button")
    )
      return;
    if (["PageUp", "PageDown"].includes(e.key)) {
      e.preventDefault();
      scroller.scrollBy({
        top: (e.key === "PageUp" ? -1 : 1) * scroller.clientHeight * 0.86,
        behavior: "smooth",
      });
    }
  });
  let press;
  if (pupil) setupMagnifier();
  const finish = () => {
    if (press) clearTimeout(press.timer);
    press = null;
  };
  $("main").addEventListener(
    "pointerdown",
    (e) => {
      if (!watching() || e.target.closest("aside")) return;
      if (teacherPreview) {
        e.stopPropagation();
        return;
      }
      if (!$("aside").hidden) {
        panelOpen("");
        e.stopPropagation();
        return;
      }
      if (press || e.isPrimary === false) {
        finish();
        return;
      }
      const t = setTimeout(() => {
        if (!phoneMoved) panelOpen("chat");
        finish();
      }, 600);
      press = { x: e.clientX, y: e.clientY, timer: t };
    },
    true,
  );
  $("main").addEventListener("pointermove", (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9)
      finish();
  });
  $("main").addEventListener("contextmenu", (e) => {
    if (watching() && !e.target.closest("aside")) e.preventDefault();
  });
  for (const name of ["pointerup", "pointercancel"])
    window.addEventListener(name, finish, true);
  $("main").addEventListener(
    "click",
    (e) => {
      if (teacherPreview) {
        e.preventDefault();
        e.stopPropagation();
        togglePreview();
      } else if (pupil && receiver?.ctx.state === "suspended")
        receiver.ctx.resume();
    },
    true,
  );
}

// The student zoom is local. Only the teacher can change the shared viewport.
let phoneScale = 1,
  phoneX = 0,
  phoneY = 0,
  phoneMoved = false;
function transformPhone() {
  const x = ((phoneScale - 1) * track.clientWidth) / 2,
    y = ((phoneScale - 1) * track.clientHeight) / 2;
  phoneX = limit(phoneX, -x, x);
  phoneY = limit(phoneY, -y, y);
  track.style.transform =
    phoneScale === 1
      ? ""
      : "translate(" +
        phoneX +
        "px," +
        phoneY +
        "px) scale(" +
        phoneScale +
        ")";
}
function resetPhone() {
  phoneScale = 1;
  phoneX = 0;
  phoneY = 0;
  if (track) transformPhone();
}
function setupMagnifier() {
  let tap = null,
    start = null;
  stage.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary) {
        start = null;
        tap = null;
        phoneMoved = true;
        return;
      }
      if (!$("aside").hidden) return;
      start = {
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        u: phoneX,
        v: phoneY,
      };
      phoneMoved = false;
    },
    true,
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (!start) return;
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) > 7) phoneMoved = true;
      if (!phoneMoved || phoneScale === 1) return;
      phoneX = start.u + dx;
      phoneY = start.v + dy;
      transformPhone();
    },
    true,
  );
  stage.addEventListener(
    "pointercancel",
    () => {
      start = null;
      tap = null;
      phoneMoved = true;
    },
    true,
  );
  stage.addEventListener(
    "pointerup",
    (e) => {
      const now = performance.now();
      if (!start || phoneMoved || now - start.t > 300) {
        start = null;
        tap = null;
        return;
      }
      if (
        tap &&
        now - tap.time < 330 &&
        Math.hypot(tap.x - e.clientX, tap.y - e.clientY) < 36
      ) {
        if (phoneScale > 1) resetPhone();
        else {
          const box = stage.getBoundingClientRect();
          phoneScale = 2;
          phoneX = phoneScale * (box.width / 2 - e.clientX + box.left);
          phoneY = phoneScale * (box.height / 2 - e.clientY + box.top);
          transformPhone();
        }
        tap = null;
      } else tap = { time: now, x: e.clientX, y: e.clientY };
      start = null;
    },
    true,
  );
  window.addEventListener("orientationchange", resetPhone);
}
