"use strict";
// The notebook as students see it after a lesson: scroll, tap a mark, read the solution.
const base = "/api/shared/" + location.pathname.split("/")[2] + "/";
const fileURL = (id) => base + "files/" + id;
function fillPicture(node, id) {
  node.setAttribute("href", fileURL(id));
}
let info;
const tell = (patch) => ui.set({ reader: { ...ui.state.reader, ...patch } });
async function getPage(rev) {
  const r = await fetch(base + "pages/" + rev);
  if (!r.ok) throw Error(r.status);
  return r.json();
}
async function modelPicture(a) {
  const file = await (await fetch(fileURL(a.aid))).blob();
  const scene = await (await import(res("model.mjs"))).load(file);
  try {
    scene.draw(a.pose);
    return URL.createObjectURL(await jpeg(scene.canvas));
  } finally {
    scene.dispose();
  }
}
// Fills a .page element. Solids turn under a finger; nothing is saved.
function drawPage(node, a) {
  const h = a.h || 900;
  node.replaceChildren();
  node.style.aspectRatio = 1600 + "/" + h;
  if (a.aid) {
    const img = el("img");
    img.alt = "";
    img.decoding = "async";
    if (a.model) modelPicture(a).then((u) => (img.src = u), () => {});
    else img.src = fileURL(a.aid);
    node.append(img);
  }
  const svg = svgNode("svg", { viewBox: "0 0 1600 " + h }),
    paper = svgNode("g", {}),
    marks = svgNode("g", {});
  drawPaper(a, paper);
  svg.append(paper);
  drawSolids(a, svg);
  for (const s of a.ink) {
    if (s.k === "ruler" || s.k === "protractor") continue;
    const shown = shape(s, svg);
    if (s.k !== "graph" || !s.g.min) continue;
    let node = shown,
      open = false;
    const toggle = () => {
      open = !open;
      const [x, y] = s.p,
        [wide, tall] = s.g.size || [600, 450],
        h = a.h || 900,
        left = Math.max(0, Math.min(x, 1600 - wide)),
        top = Math.max(0, Math.min(y, h - tall)),
        { min, size, ...g } = s.g;
      const next = shape(open ? { ...s, p: [left, top, left + wide, top + tall], g } : s, svg);
      node.replaceWith(next);
      node = next;
      next.onclick = toggle;
    };
    node.onclick = toggle;
  }
  svg.append(marks);
  node.append(svg);
  const size = limit((30 * 1600) / Math.max(1, node.clientWidth), 20, 150);
  drawMarks({ ...a, notes: (a.notes || []).filter((o) => info.sheets[o.id]) }, marks, size);
  marks.onclick = (e) => {
    const id = e.target.closest("[data-note]")?.dataset.note;
    if (id) ui.set({ solution: a.notes.find((o) => o.id === id) });
  };
  for (const g of svg.querySelectorAll("[data-solid]")) {
    const s = { ...a.solids[+g.dataset.solid] };
    let last = null;
    g.onpointerdown = (e) => {
      g.setPointerCapture(e.pointerId);
      last = [e.clientX, e.clientY];
    };
    g.onpointermove = (e) => {
      if (!last) return;
      s.ry += (e.clientX - last[0]) * 0.012;
      s.rx += (e.clientY - last[1]) * 0.012;
      last = [e.clientX, e.clientY];
      placeSolid(s, g);
    };
    g.onpointerup = g.onpointercancel = () => (last = null);
  }
}
// Fills the window of a solution. Returns a function that forgets it.
function fillSolution(root, note) {
  let wanted = true;
  root.textContent = "Yuklanmoqda…";
  getPage(info.sheets[note.id]).then(
    (a) => {
      if (!wanted) return;
      const node = el("div");
      node.className = "page";
      root.replaceChildren(node);
      root.scrollTop = 0;
      drawPage(node, a);
    },
    () => {
      if (wanted) root.textContent = "Yechim ochilmadi. Internetni tekshiring.";
    },
  );
  return () => (wanted = false);
}

// Pages load as they come near and leave when far, so long books stay light.
const loaded = new Map();
const watcher = new IntersectionObserver(
  (list) => {
    for (const { target, isIntersecting } of list) {
      if (isIntersecting) loadPage(target);
      else if (loaded.has(target)) {
        URL.revokeObjectURL(loaded.get(target).sharp);
        loaded.delete(target);
        target.replaceChildren();
      }
    }
  },
  { rootMargin: "150% 0px" },
);
async function loadPage(node) {
  if (loaded.has(node)) return;
  const o = { a: null, density: 0 };
  loaded.set(node, o);
  try {
    o.a = await getPage(node.dataset.rev);
    if (loaded.get(node) !== o) return;
    drawPage(node, o.a);
    sharpen();
  } catch {
    if (loaded.get(node) === o) loaded.delete(node);
    node.textContent = "Bet ochilmadi. Sahifani yangilang.";
  }
}
// Draw the pages on the screen again from PDF when the browser enlarges them.
let sharpTimer;
function sharpen() {
  clearTimeout(sharpTimer);
  sharpTimer = setTimeout(async () => {
    const zoom = (visualViewport?.scale || 1) * Math.min(devicePixelRatio || 1, 3);
    for (const [node, o] of [...loaded]) {
      const r = node.getBoundingClientRect(),
        a = o.a;
      if (!a?.pdf || r.bottom < 0 || r.top > innerHeight) continue;
      const density = Math.min((r.width * zoom) / 1600, Math.sqrt(9e6 / (1600 * a.h)));
      if (density * 1600 < (a.px || 1700) * 1.15 || density < o.density * 1.15) continue;
      o.density = density;
      try {
        const [pdf, picture] = await Promise.all(
          [a.pdf, a.aid].map(async (id) => (await fetch(fileURL(id))).blob()),
        );
        const blob = await pdfRegion(a.pdf, pdf, picture, [0, 0, 1600, a.h], density);
        if (!blob || loaded.get(node) !== o) continue;
        const old = o.sharp;
        o.sharp = node.querySelector("img").src = URL.createObjectURL(blob);
        if (old) URL.revokeObjectURL(old);
      } catch {}
    }
  }, 250);
}
visualViewport?.addEventListener("resize", sharpen);
addEventListener(
  "scroll",
  () => {
    sharpen();
    const middle = document
      .elementFromPoint(innerWidth / 2, innerHeight / 2)
      ?.closest("#book > .page");
    if (middle) tell({ now: [...$("#book").children].indexOf(middle) + 1 });
  },
  { passive: true },
);
function goToPage(n) {
  if (!info || n === ui.state.reader.now) return;
  n = limit(n, 1, info.pages.length);
  $("#book").children[n - 1].scrollIntoView();
  tell({ now: n });
}
(async () => {
  try {
    const r = await fetch(base.slice(0, -1));
    if (!r.ok) {
      tell({
        note:
          {
            402: "Daftar vaqtincha yopiq. Ustozingizga murojaat qiling.",
            404: "Havola topilmadi yoki o‘chirilgan.",
          }[r.status] || "Server band. Birozdan keyin urining.",
      });
      return;
    }
    info = await r.json();
  } catch {
    tell({ note: "Internetni tekshirib, sahifani yangilang." });
    return;
  }
  document.title = info.title + " · SmartBoard";
  tell({
    title: info.title,
    teacher: info.teacher,
    total: info.pages.length,
    note: "",
  });
  for (const rev of info.pages) {
    const node = el("div");
    node.className = "page";
    node.dataset.rev = rev;
    node.style.aspectRatio = "1600/900";
    $("#book").append(node);
    watcher.observe(node);
  }
})();
