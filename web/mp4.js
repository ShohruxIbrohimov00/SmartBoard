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
async function exportMP4({ audio = "aac", fps = 15, progress = () => {} } = {}) {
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
    !(await M.canEncodeVideo("avc", { width: W, height: H, bitrate: 3e6 }))
  )
    throw Error("Bu brauzer MP4 yasay olmaydi. Kompyuterda Chrome yoki Edge bilan oching.");
  if (audio === "aac" && !(await M.canEncodeAudio("aac", { bitrate: 96000, numberOfChannels: 1, sampleRate: 48000 })))
    audio = "opus";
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
  async function picture(node, box, scale, origin) {
    const copy = node.cloneNode(true);
    copy.querySelector("#laserLayer")?.replaceChildren();
    for (const image of copy.querySelectorAll("image")) {
      const href = image.getAttribute("href");
      if (href?.startsWith("blob:")) image.setAttribute("href", await dataURL(href));
    }
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", box.width * scale);
    copy.setAttribute("height", box.height * scale);
    copy.removeAttribute("style");
    const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }),
      ),
      img = new Image();
    img.src = url;
    await img.decode();
    ctx.drawImage(
      img,
      (box.x - origin.x) * scale,
      (box.y - origin.y) * scale,
      box.width * scale,
      box.height * scale,
    );
    URL.revokeObjectURL(url);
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
    const t = board.getScreenCTM();
    ctx.save();
    ctx.setTransform(t.a * scale, t.b * scale, t.c * scale, t.d * scale, (t.e - origin.x) * scale, (t.f - origin.y) * scale);
    ctx.strokeStyle = ctx.shadowColor = "#ff2d2d";
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.shadowBlur = 3 * scale;
    for (const m of trails) {
      const age = (ms - m.ms) / 1300;
      ctx.globalAlpha = age < 0.4 ? 1 - age / 4 : 1.5 * (1 - age);
      ctx.lineWidth = m.w || 8;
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
      if (layer.id === "paper") paintLaser(ms, scale, origin);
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
      bitrate: 3e6,
      keyFrameInterval: 10,
    });
  output.addVideoTrack(video);
  const voice =
    audio === "opus"
      ? new M.EncodedAudioPacketSource("opus")
      : new M.AudioSampleSource({ codec: "aac", bitrate: 96000 });
  output.addAudioTrack(voice);
  await output.start();
  try {
    return await write();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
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
    glowing = false;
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
      await video.add(since, t - since);
      frames++;
      since = t;
      if (changed) await paintFrame(t * 1000);
    }
    await step(0.1 + (0.9 * t) / end);
  }
  await video.add(since, Math.max(1 / fps, end - since));
  frames++;
  watcher.disconnect();
  await output.finalize();
  const blob = new Blob([output.target.buffer], { type: "video/mp4" });
  return { blob, audio, frames, seconds: end, took: (performance.now() - started) / 1000 };
  }
}

// The window the teacher sees. The page was opened as /r/<id>?mp4.
async function downloadMP4(title) {
  const show = (patch) => ui.set({ mp4: { ...ui.state.mp4, ...patch } });
  const model = tape.events.some((e) => e.text.includes('"model":true'));
  show({ progress: 0, url: "", error: "", model });
  try {
    const { blob, audio } = await exportMP4({ progress: (progress) => show({ progress }) });
    show({
      progress: 100,
      url: URL.createObjectURL(blob),
      name: (title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Dars") + ".mp4",
      mb: blob.size / 1024 ** 2,
      opus: audio === "opus",
    });
  } catch (e) {
    console.error(e);
    show({ error: e.message || "MP4 yasab bo‘lmadi." });
  }
}
