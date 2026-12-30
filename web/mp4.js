"use strict";
// A recorded lesson as an MP4 file. It runs on the replay page: the messages are
// applied one moment after another and the board is painted onto a canvas. Nothing is
// captured from the screen. Not painted: GLB models.
let stopMP4 = false;
// Lets the page repaint its progress. Timers are slowed down in a hidden tab, this is not.
const breathe = () =>
  new Promise((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = ok;
    c.port2.postMessage(0);
  });
// The pen's points travel in bunches, about ten times a second, and are joined by
// straight pieces. For the file every stroke becomes a curve through the same points,
// and it grows along that curve frame by frame, in the time it took to write.
const PIECES = 6; // Of the curve between two recorded points.
const isInk = (s) => s.k === "pen" || s.k === "marker";
function curve(s) {
  const n = s.p.length / 2;
  if (!isInk(s) || n < 3) return s;
  const p = [],
    q = s.q && [],
    at = (i, c) => s.p[2 * Math.max(0, Math.min(n - 1, i)) + c];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < PIECES; j++) {
      const t = j / PIECES;
      // Catmull-Rom: the curve passes through every point that was written.
      for (const c of [0, 1]) {
        const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), e = at(i + 2, c);
        const v = b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
        p.push(Math.round(v * 100) / 100);
      }
      if (q) q.push(Math.round(s.q[i] + (s.q[i + 1] - s.q[i]) * t));
    }
  p.push(at(n - 1, 0), at(n - 1, 1));
  if (q) q.push(s.q[n - 1]);
  return { ...s, p, q };
}
// The stroke `s` as one message a frame. `marks` say how many recorded points were
// written by which moment.
function grow(s, marks, fps) {
  const full = curve(s),
    count = full.p.length / 2,
    per = count === s.p.length / 2 ? 1 : PIECES,
    frames = new Map();
  let k = 1;
  for (let j = 0; j < count; j++) {
    const point = j / per + 1;
    while (k < marks.length - 1 && marks[k].points < point) k++;
    const a = marks[k - 1],
      b = marks[k],
      share = Math.min(1, Math.max(0, (point - a.points) / (b.points - a.points || 1)));
    const frame = Math.ceil(((a.ms + (b.ms - a.ms) * share) * fps) / 1000);
    frames.set(frame, j + 1);
  }
  let sent = 0;
  return [...frames].map(([frame, upto]) => {
    const piece = { ...s, p: full.p.slice(2 * sent, 2 * upto), q: full.q && full.q.slice(sent, upto) };
    const text = JSON.stringify({ t: "preview", start: 2 * sent, s: piece });
    sent = upto;
    return { ms: Math.floor((frame * 1000) / fps), key: false, text };
  });
}
function smoothInk(events, fps = 30) {
  const out = [];
  let line = null, // The stroke being written: its messages and marks.
    before = 0;
  const keep = () => {
    if (line) out.push(...line.events);
    line = null;
  };
  for (const e of events) {
    const m = /"t":"(preview|stroke|cancelInk|page|sheet|edit)"/.test(e.text) ? JSON.parse(e.text) : null;
    if (m?.t === "preview" && isInk(m.s) && (!m.start || line?.sent === m.start)) {
      if (!m.start) {
        keep();
        line = { k: m.s.k, events: [], marks: [{ ms: Math.max(before, e.ms - 90), points: 0 }] };
      }
      line.sent = m.start + m.s.p.length;
      line.events.push(e);
      line.marks.push({ ms: e.ms, points: line.sent / 2 });
    } else if (m?.t === "stroke" && isInk(m.s)) {
      // The end of a stroke was written after the last bunch had left.
      const total = m.s.p.length / 2,
        same = line && line.k === m.s.k && line.sent <= m.s.p.length,
        marks = same ? line.marks : [{ ms: before, points: 0 }];
      if (!same) keep();
      if (marks.at(-1).points < total) marks.push({ ms: e.ms, points: total });
      out.push(...grow(m.s, marks, fps), { ...e, text: JSON.stringify({ ...m, s: curve(m.s) }) });
      line = null;
    } else {
      if (m && m.t !== "preview") keep();
      // Ink that arrives whole is drawn with the same curves.
      if (m?.ink) out.push({ ...e, text: JSON.stringify({ ...m, ink: m.ink.map(curve) }) });
      else if (m?.t === "edit")
        out.push({ ...e, text: JSON.stringify({ ...m, add: m.add.map((a) => ({ ...a, s: curve(a.s) })) }) });
      else out.push(e);
    }
    before = e.ms;
  }
  keep();
  return out.sort((a, b) => a.ms - b.ms);
}
async function exportMP4({ audio = "aac", fps = 30, progress = () => {} } = {}) {
  const M = await import("/web/vendor/mediabunny.mjs"),
    started = performance.now(),
    W = 1920,
    H = 1080;
  if (!tape) throw Error("Yozuv hali yuklanmadi");
  tape.audio.pause();
  stopMP4 = false;
  if (
    !window.VideoEncoder ||
    !window.AudioDecoder ||
    !(await M.canEncodeVideo("avc", { width: W, height: H, bitrate: 6e5 }))
  )
    throw Error("Bu brauzer MP4 yasay olmaydi. Kompyuterda Chrome yoki Edge bilan oching.");
  // The browser's own AAC does not go below 96 kbit/s. This one writes a voice at half that.
  if (audio === "aac") M.registerAacEncoder();
  let percent = -1;
  async function step(share) {
    if (stopMP4) throw Error("Bekor qilindi");
    const next = Math.floor(share * 100);
    if (next === percent) return;
    progress((percent = next));
    await breathe();
  }

  // A stage of 16:9, whatever the window is.
  const css = el("style");
  css.textContent =
    "#app{width:960px;height:540px}#app #foot,#app #rail{display:none!important}";
  document.head.append(css);
  fit();

  const canvas = el("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingQuality = "high";

  const inlined = new Map();
  async function dataURL(url) {
    if (!inlined.has(url)) {
      const blob = await (await fetch(url)).blob(),
        reader = new FileReader();
      reader.readAsDataURL(blob);
      await new Promise((ok) => (reader.onload = ok));
      inlined.set(url, reader.result);
    }
    return inlined.get(url);
  }
  // Files arrive after the message that shows them.
  async function settled() {
    const waiting = () =>
      (page().aid && !page().model && !page().sheet && shownAid !== page().aid) ||
      document.querySelector("#track image[data-aid]:not([href])");
    for (let i = 0; i < 300 && waiting(); i++)
      await new Promise((ok) => setTimeout(ok, 20));
    if (waiting()) throw Error("Darsdagi fayl ochilmadi");
  }
  // The board's last picture. While a line is being written nothing else changes, so the
  // picture is used again and only the new line is painted over it.
  let kept = { text: "", img: null };
  async function picture(node, box, scale, origin) {
    const copy = node.cloneNode(true);
    copy.querySelector("#laserLayer")?.replaceChildren();
    copy.querySelector("#temp")?.replaceChildren();
    for (const image of copy.querySelectorAll("image")) {
      const href = image.getAttribute("href");
      if (href?.startsWith("blob:")) image.setAttribute("href", await dataURL(href));
    }
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", box.width * scale);
    copy.setAttribute("height", box.height * scale);
    copy.removeAttribute("style");
    const text = new XMLSerializer().serializeToString(copy);
    let img = node === board && kept.text === text ? kept.img : null;
    if (!img) {
      const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
      img = new Image();
      img.src = url;
      await img.decode();
      URL.revokeObjectURL(url);
      if (node === board) kept = { text, img };
    }
    ctx.drawImage(
      img,
      (box.x - origin.x) * scale,
      (box.y - origin.y) * scale,
      box.width * scale,
      box.height * scale,
    );
  }
  // Canvas painting in the units of the board.
  function onBoard(scale, origin) {
    const t = board.getScreenCTM();
    ctx.setTransform(t.a * scale, t.b * scale, t.c * scale, t.d * scale, (t.e - origin.x) * scale, (t.f - origin.y) * scale);
  }
  // The line being written: the paths and circles that shape() makes.
  function paintWriting(scale, origin) {
    ctx.save();
    onBoard(scale, origin);
    ctx.lineCap = ctx.lineJoin = "round";
    for (const n of $("#temp").children) {
      const of = (name) => n.getAttribute(name);
      let path;
      if (n.tagName === "circle") {
        path = new Path2D();
        path.arc(+of("cx"), +of("cy"), +of("r"), 0, 2 * Math.PI);
      } else path = new Path2D(of("d"));
      ctx.globalAlpha = +(of("opacity") ?? 1);
      if (of("fill") !== "none") {
        ctx.fillStyle = of("fill");
        ctx.fill(path);
      }
      if (of("stroke") !== "none") {
        ctx.strokeStyle = of("stroke");
        ctx.lineWidth = +of("stroke-width");
        ctx.stroke(path);
      }
    }
    ctx.restore();
  }
  // What a box shows is cut to the paper or window that holds it.
  function clipTo(node, scale, origin) {
    const b = node.getBoundingClientRect();
    ctx.beginPath();
    ctx.rect((b.x - origin.x) * scale, (b.y - origin.y) * scale, b.width * scale, b.height * scale);
    ctx.clip();
  }
  const shown = (n) => n && n.getClientRects().length > 0;
  // The trails fade by the clock of the page, so they are painted here by the lesson's clock.
  const lasers = tape.events
    .filter((e) => e.text.includes('"laser"'))
    .map((e) => ({ ms: e.ms, ...JSON.parse(e.text) }))
    .filter((m) => m.t === "laser" && m.p?.length >= 2);
  const lit = (ms) => lasers.filter((m) => m.ms <= ms && ms - m.ms < 1300);
  function paintLaser(ms, scale, origin) {
    const trails = lit(ms).filter((m) => m.n === page().n);
    if (!trails.length) return;
    ctx.save();
    onBoard(scale, origin);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.shadowBlur = Math.min(3, (lasers.at(-1)?.w || 4) / 3) * scale;
    for (const m of trails) {
      const age = (ms - m.ms) / 1300;
      ctx.globalAlpha = age < 0.4 ? 1 - age / 4 : 1.5 * (1 - age);
      ctx.lineWidth = m.w || 4;
      ctx.strokeStyle = ctx.shadowColor = /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : "#ff2d2d";
      ctx.stroke(new Path2D("M" + m.p.map(Number).join(" ") + (m.p.length === 2 ? "l.1 0" : "")));
    }
    ctx.restore();
  }
  async function paintFrame(ms) {
    const origin = $("#stage").getBoundingClientRect(),
      scale = W / origin.width;
    ctx.fillStyle = "#f1f4f8";
    ctx.fillRect(0, 0, W, H);
    // Bottom to top, as the styles stack them.
    const layers = [$("#pageStill"), $("#paper"), $("#sheetBody")]
      .filter(shown)
      .sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0));
    for (const layer of layers) {
      ctx.save();
      clipTo(layer, scale, origin);
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, W, H);
      for (const image of layer.querySelectorAll(".leafContent img")) {
        await image.decode();
        const b = image.getBoundingClientRect();
        ctx.drawImage(image, (b.x - origin.x) * scale, (b.y - origin.y) * scale, b.width * scale, b.height * scale);
      }
      for (const svg of layer.querySelectorAll("svg"))
        if (shown(svg)) await picture(svg, svg.getBoundingClientRect(), scale, origin);
      if (layer.id === "paper") {
        paintWriting(scale, origin);
        paintLaser(ms, scale, origin);
      }
      ctx.restore();
      // The blue frame of the solution window.
      if (layer.id === "sheetBody") {
        const b = layer.getBoundingClientRect();
        ctx.strokeStyle = "#3159e9";
        ctx.lineWidth = 4 * scale;
        ctx.strokeRect((b.x - origin.x) * scale, (b.y - origin.y) * scale, b.width * scale, b.height * scale);
      }
    }
    const head = $("#sheetHead");
    if (shown(head)) {
      const b = head.getBoundingClientRect(),
        x = (b.x - origin.x) * scale,
        y = (b.y - origin.y) * scale;
      const title = getComputedStyle($("#sheetTitle"));
      ctx.fillStyle = "#3159e9";
      ctx.beginPath();
      ctx.roundRect(x - 2 * scale, y, (b.width + 4) * scale, b.height * scale, [12 * scale, 12 * scale, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.font = title.fontWeight + " " + parseFloat(title.fontSize) * scale + "px " + title.fontFamily;
      ctx.textBaseline = "middle";
      ctx.fillText($("#sheetTitle").textContent, x + 14 * scale, y + (b.height * scale) / 2);
    }
  }

  const output = new M.Output({
      format: new M.Mp4OutputFormat({ fastStart: "in-memory" }),
      target: new M.BufferTarget(),
    }),
    video = new M.CanvasSource(canvas, {
      codec: "avc",
      bitrate: 6e5,
      keyFrameInterval: 60,
      contentHint: "text",
    });
  output.addVideoTrack(video);
  const voice =
    audio === "opus"
      ? new M.EncodedAudioPacketSource("opus")
      : new M.AudioSampleSource({ codec: "aac", bitrate: 48000 });
  output.addAudioTrack(voice);
  await output.start();
  const recorded = tape.events;
  tape.events = smoothInk(recorded, fps);
  tape.next = 0;
  try {
    return await write();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    tape.events = recorded;
    tape.next = 0;
    css.remove();
    fit();
  }

  async function write() {

  // Sound. Every packet is 40 ms. Opus goes in as it is, AAC is encoded again.
  const config = { codec: "opus", sampleRate: 48000, numberOfChannels: 1 };
  if (audio === "opus") {
    for (let i = 0; i < tape.line.length; i++) {
      await step((0.1 * i) / tape.line.length);
      await voice.add(
        new M.EncodedPacket(tape.line[i], "key", i * 0.04, 0.04),
        i ? undefined : { decoderConfig: config },
      );
    }
  } else {
    let decoded = [],
      failure = null;
    const decoder = new AudioDecoder({
      output: (data) => decoded.push(data),
      error: (e) => (failure = e),
    });
    decoder.configure(config);
    const drain = async () => {
      for (const data of decoded.splice(0)) {
        const sample = new M.AudioSample(data);
        await voice.add(sample);
        sample.close();
      }
    };
    for (let i = 0; i < tape.line.length; i++) {
      decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: i * 40000, data: tape.line[i] }));
      if (decoder.decodeQueueSize > 50)
        await new Promise((ok) => decoder.addEventListener("dequeue", ok, { once: true }));
      await drain();
      await step((0.1 * i) / tape.line.length);
    }
    await decoder.flush();
    await drain();
    decoder.close();
    if (failure) throw failure;
  }

  // Picture. A frame is written only when the board changes, and at least every second.
  // The callback empties the observer's own queue while a file is awaited, so it
  // only leaves a flag.
  let dirty = false;
  const watcher = new MutationObserver(() => (dirty = true));
  watcher.observe($("#track"), { subtree: true, childList: true, attributes: true, characterData: true });
  seekTape(0);
  await settled();
  await paintFrame(0);
  watcher.takeRecords();
  dirty = false;
  const end = tape.total / 1000;
  let since = 0,
    frames = 0,
    glowing = false,
    encoding;
  // The frame is copied from the canvas at once, so the canvas is free to be painted.
  async function encode(from, length) {
    await encoding;
    encoding = video.add(from, length);
    encoding.catch(() => {}); // It is thrown where it is awaited.
  }
  for (let i = 1; i / fps < end; i++) {
    const t = i / fps,
      next = tape.next;
    applyTape(t * 1000);
    if (tape.next !== next) await settled();
    // One more picture after the last trail has gone.
    const glows = lit(t * 1000).length > 0,
      changed = watcher.takeRecords().length > 0 || dirty || glows || glowing;
    dirty = false;
    glowing = glows;
    if (changed || t - since >= 1) {
      // The canvas still holds the picture that was true from `since` until now.
      await encode(since, t - since);
      frames++;
      since = t;
      if (changed) await paintFrame(t * 1000);
    }
    await step(0.1 + (0.9 * t) / end);
  }
  await encode(since, Math.max(1 / fps, end - since));
  await encoding;
  frames++;
  watcher.disconnect();
  await output.finalize();
  const blob = new Blob([output.target.buffer], { type: "video/mp4" });
  return { blob, frames, seconds: end, took: (performance.now() - started) / 1000 };
  }
}

// The window the teacher sees. The page was opened as /r/<id>?mp4.
async function downloadMP4(title) {
  const show = (patch) => ui.set({ mp4: { ...ui.state.mp4, ...patch } });
  const model = tape.events.some((e) => e.text.includes('"model":true'));
  show({ progress: 0, url: "", error: "", model });
  try {
    const { blob } = await exportMP4({ progress: (progress) => show({ progress }) });
    show({
      progress: 100,
      url: URL.createObjectURL(blob),
      name: (title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Dars") + ".mp4",
      mb: blob.size / 1024 ** 2,
    });
  } catch (e) {
    console.error(e);
    show({ error: e.message || "MP4 yasab bo‘lmadi." });
  }
}
