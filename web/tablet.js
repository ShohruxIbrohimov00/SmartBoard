"use strict";
// Only committed vector strokes are stored. The local preview canvas is disposable.
const tabletPrefs = { pressure: true, gain: 3, palm: "normal", undo: false };
let inputKind = null,
  wet = null,
  paintFrame = 0;
function variablePen(s) {
  return s.k === "pen" && s.q?.length > 0 && s.q.length * 2 === s.p.length;
}
function penWidth(s, i) {
  if (!s.q) return s.w;
  const q = limit((s.q[i] ?? 50) / 100, 0, 1);
  return s.w * limit(1 + (q - 0.5) * (0.6 + 0.29 * (s.gain || 3)), 0.25, 2.1);
}
function pressureShape(s, target) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const left = [],
    right = [],
    p = s.p,
    n = s.q.length;
  const fmt = (x) => Math.round(x * 100) / 100;
  const xy = (x, y) => fmt(x) + " " + fmt(y);
  let tail, head;
  for (let i = 0; i < n; i++) {
    const j = i * 2,
      a = Math.max(0, j - 2),
      b = Math.min(j + 2, p.length - 2);
    let dx = p[b] - p[a],
      dy = p[b + 1] - p[a + 1];
    if (dx === 0 && dy === 0) dx = 1;
    const r = penWidth(s, i) / 2,
      k = r / Math.hypot(dx, dy),
      x = p[j],
      y = p[j + 1];
    dx *= k;
    dy *= k;
    left.push(xy(x - dy, y + dx));
    right.push(xy(x + dy, y - dx));
    if (i === 0)
      head =
        "C" +
        xy(x + dy - 1.33 * dx, y - dx - 1.33 * dy) +
        " " +
        xy(x - dy - 1.33 * dx, y + dx - 1.33 * dy) +
        " " +
        left[0];
    if (i === n - 1)
      tail =
        "C" +
        xy(x - dy + 1.33 * dx, y + dx + 1.33 * dy) +
        " " +
        xy(x + dy + 1.33 * dx, y - dx + 1.33 * dy) +
        " " +
        right[i];
  }
  path.setAttribute(
    "d",
    "M" +
      left.join("L") +
      tail +
      right
        .reverse()
        .slice(1)
        .map((t) => "L" + t)
        .join("") +
      head +
      "Z",
  );
  path.dataset.pressure = "1";
  path.setAttribute("fill", s.c);
  path.setAttribute("stroke", "none");
  target.append(path);
  return path;
}
function beginWet() {
  if (draft.k !== "pen") return;
  const c = $("#wetInk"),
    r = board.getBoundingClientRect(),
    v = board.viewBox.baseVal;
  const dpr = Math.min(
    devicePixelRatio || 1,
    3,
    4096 / Math.max(r.width, r.height),
  );
  const w = Math.max(1, Math.round(r.width * dpr)),
    h = Math.max(1, Math.round(r.height * dpr));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext("2d");
  ctx.setTransform(
    w / v.width,
    0,
    0,
    h / v.height,
    (-v.x * w) / v.width,
    (-v.y * h) / v.height,
  );
  ctx.strokeStyle = ctx.fillStyle = draft.c;
  ctx.lineCap = ctx.lineJoin = "round";
  wet = { ctx, next: 0, first: 0, last: 0, frames: 0 };
  c.hidden = false;
}
function requestPaint() {
  if (!paintFrame)
    paintFrame = requestAnimationFrame((now) => {
      paintFrame = 0;
      if (!draft) return;
      paint();
      if (!wet || snapped) return;
      if (!wet.frames || now - wet.last > 180) {
        wet.first = now;
        wet.frames = 0;
      }
      wet.last = now;
      wet.frames++;
    });
}
function paintWet(s) {
  if (!wet) beginWet();
  const { ctx } = wet;
  for (let i = wet.next; i < s.p.length; i += 2) {
    const x = s.p[i],
      y = s.p[i + 1],
      w = penWidth(s, i / 2);
    ctx.beginPath();
    if (!i) {
      ctx.arc(x, y, w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = (w + penWidth(s, i / 2 - 1)) / 2;
      ctx.moveTo(s.p[i - 2], s.p[i - 1]);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  wet.next = s.p.length;
}
function clearWet() {
  cancelAnimationFrame(paintFrame);
  paintFrame = 0;
  if (!wet) return;
  if (wet.frames > 1 && wet.last - wet.first >= 750) {
    const fps = Math.round((1000 * (wet.frames - 1)) / (wet.last - wet.first));
    $("#frameSample").textContent =
      "Oxirgi uzun chiziq · " + fps + " kadr/s (doska yangilanishi)";
  }
  const { ctx } = wet;
  ctx.resetTransform();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.canvas.hidden = true;
  wet = null;
}
function cancelTouchStroke() {
  if (inputKind !== "touch" || !draft) return;
  if (draft.hit) {
    const snap = undo.pop();
    if (snap) page().ink = snap.ink;
    $("#strokes").replaceChildren();
    page().ink.forEach((s) => shape(s, $("#strokes")));
  }
  clearWet();
  clearTimeout(snapTimer);
  pointer = null;
  inputKind = null;
  draft = anchor = snapped = null;
  from = 0;
  $("#temp").replaceChildren();
  refreshButtons();
  send({ t: "cancelInk" });
}
// Track each contact independently. A pen arriving after the palm preempts navigation.
const fingers = new Map();
let pinch = null,
  penID = null,
  guardUntil = 0,
  viewFrame = 0,
  lastView = 0;
function largeContact(e) {
  const size = Math.max(e.width || 0, e.height || 0);
  return size > (tabletPrefs.palm === "strict" ? 23 : 38);
}
function suppress(e) {
  e.preventDefault();
  e.stopPropagation();
}
function stopGestures() {
  stopMomentum();
  swipe = null;
  if (pinch) endPinch(false);
  cancelTouchStroke();
  fingers.clear();
  if (solidDrag && solidDrag.touch) {
    solidDrag = null;
    sendSolid(true);
  }
}
function sendView(final = false) {
  const now = performance.now();
  if (final || now - lastView >= 58) {
    lastView = now;
    send({
      t: "view",
      n: pageNo,
      aid: page().aid,
      view: page().view || [1, 0.5, 0.5],
    });
  }
  if (final) scheduleSave();
}
function pair() {
  const [a, b] = [...fingers.values()];
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}
function startPinch() {
  swipe = null;
  cancelTouchStroke();
  const m = pair(),
    r = board.getBoundingClientRect();
  const [z, u, v] = page().view || [1, 0.5, 0.5];
  pinch = {
    ...m,
    r,
    z,
    u,
    v,
    scroll: scroller.scrollTop,
    page: page(),
    time: performance.now(),
    moved: false,
    ax: ((m.x - r.left) / r.width + (z - 1) * u) / z,
    ay: ((m.y - r.top) / r.height + (z - 1) * v) / z,
  };
}
function paintPinch() {
  viewFrame = 0;
  if (!pinch || fingers.size !== 2 || pinch.page !== page()) return;
  const p = pinch,
    m = pair(),
    r = p.r;
  if (
    !p.moved &&
    Math.max(Math.abs(m.d - p.d), Math.hypot(m.x - p.x, m.y - p.y)) < 5
  )
    return;
  p.moved = true;
  const ratio = Math.abs(m.d - p.d) < 5 ? 1 : m.d / p.d;
  let z = limit(p.z * ratio, 1, 5);
  if (z < 1.015) z = 1;
  const x =
    z === 1
      ? 0.5
      : limit((p.ax * z - (m.x - r.left) / r.width) / (z - 1), 0, 1);
  const uy = p.ay * z - (m.y - r.top) / r.height;
  const y = z === 1 ? 0.5 : limit(uy / (z - 1), 0, 1);
  // Continue across sheets when a vertical pan reaches the edge of a page.
  const extra = ratio === 1 ? (uy - y * (z - 1)) * r.height : 0;
  scroller.scrollTop = p.scroll + extra;
  page().view = [z, x, y];
  applyView();
  sendView();
}
function endPinch(tap) {
  if (!pinch) return;
  cancelAnimationFrame(viewFrame);
  viewFrame = 0;
  if (fingers.size === 2) paintPinch();
  const old = pinch;
  pinch = null;
  if (old.page !== page()) return;
  if (old.moved) {
    sendView(true);
    sendFocus();
    if (!scrolling) syncScroll();
  } else if (tap && tabletPrefs.undo && performance.now() - old.time < 270)
    $("#undo").click();
}
function startContact(e) {
  if (watching()) return;
  stopMomentum();
  const touch = e.pointerType === "touch",
    pen = e.pointerType === "pen";
  const leaf = e.target.closest(".leaf");
  // The selection has its own handlers. A palm or a second finger may not drag it.
  if (
    e.target.closest("#selection") &&
    (!touch ||
      (penID === null &&
        !fingers.size &&
        performance.now() >= guardUntil &&
        !largeContact(e)))
  )
    return;
  if (pen) {
    if (penID !== null && penID !== e.pointerId) {
      suppress(e);
      return;
    }
    stopGestures();
    penID = e.pointerId;
  } else if (touch) {
    if (
      penID !== null ||
      performance.now() < guardUntil ||
      largeContact(e) ||
      inputKind === "pen" ||
      fingers.size >= 2
    ) {
      suppress(e);
      return;
    }
    if (solidDrag) {
      if (solidDrag.touch) solidContact(e);
      else suppress(e);
      return;
    }
    if (!fingers.size && e.target.closest("#board") && solidContact(e)) {
      if (solidDrag) solidDrag.touch = true;
      return;
    }
    if (turning && e.target.closest("#board")) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      suppress(e);
      scroller.setPointerCapture(e.pointerId);
      startPinch();
      return;
    }
  }
  if (!touch && e.target.closest("#board") && solidContact(e)) return;
  if (pointer !== null || swipe) {
    suppress(e);
    return;
  }
  if (!touch && (e.target === track || e.target === scroller)) return;
  if (
    touch &&
    (!fingerInk || moving || e.target === track || e.target === scroller)
  ) {
    suppress(e);
    scroller.setPointerCapture(e.pointerId);
    if (touch && tabletPrefs.palm === "strict" && !moving) return;
    swipe = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      last: performance.now(),
      v: 0,
      pan: false,
    };
    return;
  }
  if (leaf) {
    suppress(e);
    clearTimeout(scrollQuiet);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    scrolling = false;
    selectInPlace(Number(leaf.dataset.index));
    if (!page().model && !moving) board.onpointerdown(e);
  }
}
function moveContact(e) {
  if (!fingers.has(e.pointerId)) return;
  if (largeContact(e)) {
    stopGestures();
    suppress(e);
    return;
  }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) {
    suppress(e);
    if (!viewFrame) viewFrame = requestAnimationFrame(paintPinch);
    return;
  }
  if (!swipe || swipe.id !== e.pointerId) return;
  const now = performance.now(),
    dt = Math.max(6, now - swipe.last),
    d = swipe.y - e.clientY,
    dx = swipe.x - e.clientX;
  const [z, x, y] = page().view || [1, 0.5, 0.5];
  let rest = d;
  if (z > 1) {
    const r = board.getBoundingClientRect(),
      sx = r.width * (z - 1),
      sy = r.height * (z - 1);
    const ny = limit(y + d / sy, 0, 1);
    page().view = [z, limit(x + dx / sx, 0, 1), ny];
    rest -= (ny - y) * sy;
    applyView();
    sendView();
    swipe.pan = true;
  }
  scroller.scrollTop += rest;
  swipe.v = limit(0.55 * swipe.v + (0.45 * rest) / dt, -3, 3);
  swipe.x = e.clientX;
  swipe.y = e.clientY;
  swipe.last = now;
}
function endContact(e) {
  if (e.pointerId === penID) {
    penID = null;
    guardUntil =
      performance.now() + (tabletPrefs.palm === "strict" ? 320 : 155);
  }
  if (e.pointerType === "touch" && fingers.has(e.pointerId)) {
    if (pinch) {
      endPinch(e.type === "pointerup");
      fingers.clear();
    } else fingers.delete(e.pointerId);
  }
  if (!swipe || swipe.id !== e.pointerId) return;
  if (swipe.pan) sendView(true);
  if (
    e.pointerType === "touch" &&
    e.type === "pointerup" &&
    performance.now() - swipe.last < 70 &&
    Math.abs(swipe.v) > 0.18
  )
    inertia(swipe.v);
  swipe = null;
}
function installContacts() {
  if (pupil) return;
  scroller.addEventListener("pointerdown", startContact, true);
  scroller.addEventListener("pointermove", moveContact, true);
  for (const event of ["pointerup", "pointercancel"])
    window.addEventListener(event, endContact, true);
  window.addEventListener("blur", () => {
    stopGestures();
    penID = null;
  });
  scroller.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey || watching() || e.target.closest("[data-solid]")) return;
      e.preventDefault();
      setZoom((page().view?.[0] || 1) * Math.exp(-e.deltaY * 0.003));
    },
    { passive: false },
  );
}
function showLocal(ok) {
  const date = new Date().toLocaleTimeString("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
  });
  $("#deviceSave").textContent = ok
    ? "Qurilmada saqlandi · " + date
    : "Saqlashni tekshiring";
  const info = $("#savedLocal");
  info.textContent = ok
    ? navigator.onLine
      ? ""
      : "Oflayn · Saqlandi"
    : "Saqlanmadi";
  info.classList.toggle("error", !ok);
}
function setFingerUI() {
  const b = $("#finger");
  b.hidden = false;
  icon(b.querySelector("i"), fingerInk ? "hand5" : "stylus");
  b.querySelector("span").textContent = fingerInk ? "Barmoq" : "Stilus";
  b.title = fingerInk
    ? "Stilus va barmoq bilan yozish"
    : "Faqat stilus bilan yozish";
  b.setAttribute("aria-label", b.title + " · Sozlash");
  for (const [id, on] of [
    ["#touchMode", fingerInk],
    ["#stylusMode", !fingerInk],
  ]) {
    $(id).classList.toggle("active", on);
    $(id).setAttribute("aria-pressed", String(on));
  }
  $("#inputHint").textContent =
    (fingerInk
      ? "Barmoq yoki stilus bilan yozing. "
      : tabletPrefs.palm === "strict"
        ? "Bir barmoq varaqqa ta’sir qilmaydi. "
        : "Bir barmoq bilan daftarni suring. ") +
    "Ikki barmoq bilan sahifani suring yoki masshtabni o‘zgartiring.";
  $("#pressureRow").classList.toggle("dim", !tabletPrefs.pressure);
  $("#pressureLevel").disabled = !tabletPrefs.pressure;
}
function setupTablet() {
  if (pupil) return;
  const key = "smartboard.stylus.5";
  try {
    const a = JSON.parse(localStorage.getItem(key));
    if (a) {
      tabletPrefs.pressure = a.pressure !== false;
      tabletPrefs.gain = limit(+a.gain || 3, 1, 5);
      tabletPrefs.palm = a.palm === "strict" ? "strict" : "normal";
      tabletPrefs.undo = !!a.undo;
      fingerInk = !!a.touch;
    }
  } catch {}
  $("#palm").value = tabletPrefs.palm;
  $("#usePressure").checked = tabletPrefs.pressure;
  $("#pressureLevel").value = tabletPrefs.gain;
  $("#tapUndo").checked = tabletPrefs.undo;
  function update() {
    Object.assign(tabletPrefs, {
      pressure: $("#usePressure").checked,
      gain: Number($("#pressureLevel").value),
      palm: $("#palm").value,
      undo: $("#tapUndo").checked,
    });
    setFingerUI();
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ ...tabletPrefs, touch: fingerInk }),
      );
    } catch {}
  }
  for (const id of ["#palm", "#usePressure", "#pressureLevel", "#tapUndo"])
    $(id).oninput = update;
  $("#stylusMode").onclick = () => {
    fingerInk = false;
    update();
  };
  $("#touchMode").onclick = () => {
    fingerInk = true;
    update();
  };
  $("#finger").onclick = $("#tabletMenu").onclick = () => {
    $("#menu").close();
    $("#tablet").showModal();
    setFingerUI();
  };
  $("#doneTablet").onclick = $("#closeTablet").onclick = () =>
    $("#tablet").close();
  const c = $("#trial"),
    ctx = c.getContext("2d");
  let last = null;
  function probe(e) {
    const isPen = e.pointerType === "pen",
      q = isPen && e.pressure ? e.pressure : 0.5;
    const allow = e.pointerType !== "touch" || (fingerInk && !largeContact(e));
    const r = c.getBoundingClientRect(),
      x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height;
    $("#probe").textContent = isPen
      ? "Stilus · " + Math.round(e.pressure * 100) + "%"
      : e.pointerType === "touch"
        ? allow
          ? "Barmoq"
          : "Tegish bloklandi"
        : "Sichqoncha";
    $("#pressureGauge").value = isPen ? e.pressure : 0;
    if (!allow) return;
    $("#trialHint").hidden = true;
    const w = penWidth(
      {
        w: 11,
        gain: tabletPrefs.gain,
        q: tabletPrefs.pressure && isPen ? [q * 100] : null,
      },
      0,
    );
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2654c8";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(last?.x ?? x - 0.1, last?.y ?? y);
    ctx.lineTo(x, y);
    ctx.stroke();
    last = { x, y, id: e.pointerId };
  }
  c.onpointerdown = (e) => {
    e.preventDefault();
    if (last && e.pointerType !== "pen") return;
    last = null;
    c.setPointerCapture(e.pointerId);
    probe(e);
  };
  c.onpointermove = (e) => {
    if (last?.id === e.pointerId) probe(e);
  };
  c.onlostpointercapture = (e) => {
    if (last?.id === e.pointerId) last = null;
  };
  $("#wipeTrial").onclick = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    $("#trialHint").hidden = false;
    $("#probe").textContent = "Stilusni ekranga tekkizing";
    $("#pressureGauge").value = 0;
  };
  window.addEventListener("offline", () => {
    save();
    toast("Internet uzildi. Daftarda ishlashni davom ettiring.");
  });
  window.addEventListener("online", () => {
    if (!$("#savedLocal").classList.contains("error"))
      $("#savedLocal").textContent = "";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  if (location.pathname === "/" && "serviceWorker" in navigator)
    navigator.serviceWorker.register("/sw.js").catch(() => {});
}
