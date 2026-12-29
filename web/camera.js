"use strict";
// Shared layout travels with the board. VP8 payloads have a separate connection.
let camera = {
  on: false,
  mode: "float",
  round: true,
  x: 0.97,
  y: 0.04,
  size: 24,
  side: 30,
};
let stream = null,
  ticket = null,
  videoWire = null,
  encoders = [],
  decoder = null,
  decLayer = -1,
  clock = 0,
  mask = 1,
  videoTimer,
  mutedVideo = false,
  cameraAttempt = 0;
const rates = [
  [128, 96, 4, 19000],
  [256, 192, 8, 66000],
  [480, 360, 15, 212000],
];
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
function cameraUI() {
  const frame = $("#camera"),
    side = camera.mode === "side",
    visible = camera.on && (!pupil || !mutedVideo);
  const rail = $("#rail"),
    holder = side ? rail : $("#camAnchor");
  if (frame.parentElement !== holder) holder.append(frame);
  frame.hidden = !visible;
  rail.hidden = !visible || !side;
  rail.style.width = camera.side + "%";
  frame.classList.toggle("circle", camera.round && !side);
  frame.classList.toggle("floating", !side);
  frame.style.width = side ? "100%" : camera.size + "%";
  frame.style.maxWidth = side
    ? "100%"
    : (camera.round ? 0.55 : 0.74) * $("#camAnchor").clientHeight + "px";
  frame.style.left = side ? "auto" : 100 * camera.x + "%";
  frame.style.top = side ? "auto" : 100 * camera.y + "%";
  frame.style.transform = side
    ? "none"
    : "translate(" + -100 * camera.x + "%," + -100 * camera.y + "%)";
  $("#localCamera").hidden = pupil;
  $("#remoteCamera").hidden = !pupil;
  $("#camButton").classList.toggle("active", visible);
  $("#camButton span").textContent = pupil ? "Video" : "Kamera";
  $("#camButton").hidden = pupil && !camera.on;
  $("#camOn").textContent = pupil
    ? mutedVideo
      ? "Videoni ko‘rsatish"
      : "Faqat doska va ovoz"
    : camera.on
      ? "Kamerani o‘chirish"
      : "Kamerani yoqish";
  $("#camOn").className = visible ? "danger" : "blue";
  $("#position").hidden = side;
  $("#sideSize").hidden = !side;
  $("#round").classList.toggle("active", camera.round);
  $("#box").classList.toggle("active", !camera.round);
  document
    .querySelectorAll("[data-mode]")
    .forEach((n) =>
      n.classList.toggle("active", n.dataset.mode === camera.mode),
    );
  $("#camStatus").textContent = pupil
    ? mutedVideo
      ? "Video o‘chiq"
      : decLayer < 0
        ? "Videoga ulanmoqda…"
        : "Qabul qilinmoqda · " +
          rates[decLayer][0] +
          " × " +
          rates[decLayer][1]
    : camera.on
      ? online
        ? "Jonli darsga uzatilmoqda"
        : "Faqat siz ko‘rasiz. Jonli dars boshlansa kamera ham uzatiladi."
      : "Yoqilganda jonli darsdagilar sizni ko‘radi.";
}
function announceCamera() {
  if (!pupil) send({ t: "camera", cam: camera });
}
function updateCamera() {
  cameraUI();
  announceCamera();
  startWire();
}
function receiveCamera(state) {
  if (!state) return;
  camera = { ...camera, ...state };
  cameraUI();
  startWire();
}
function stopCamera() {
  cameraAttempt++;
  camera.on = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $("#localCamera").srcObject = null;
  dropWire();
  cameraUI();
  announceCamera();
}
function setTicket(value) {
  dropWire();
  ticket = value;
  startWire();
}
function dropWire() {
  const old = videoWire;
  videoWire = null;
  old?.close();
  clearInterval(videoTimer);
  encoders.forEach((o) => {
    if (o.codec.state !== "closed") o.codec.close();
  });
  encoders = [];
  mask = 1;
  if (decoder?.state === "configured") decoder.close();
  decoder = null;
  decLayer = -1;
  const cn = $("#remoteCamera");
  cn.getContext("2d").clearRect(0, 0, cn.width, cn.height);
  $("#camMsg").textContent = pupil ? "Ulanmoqda…" : "";
}
async function enableCamera(device) {
  const attempt = ++cameraAttempt;
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error("Kamera uchun HTTPS yoki localhost kerak");
  if (!window.VideoEncoder && location.protocol !== "file:")
    throw Error("Uzatish uchun yangilangan Chrome kerak");
  if (
    window.VideoEncoder &&
    !(
      await VideoEncoder.isConfigSupported({
        codec: "vp8",
        width: 480,
        height: 360,
        bitrate: 212000,
      })
    ).supported
  )
    throw Error("Brauzer VP8 uzatishni qo‘llamaydi");
  const media = await navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 18 },
      ...(device ? { deviceId: { exact: device } } : { facingMode: "user" }),
    },
    audio: false,
  });
  if (attempt !== cameraAttempt) {
    media.getTracks().forEach((t) => t.stop());
    return;
  }
  const v = $("#localCamera");
  const old = stream;
  stream = media;
  v.srcObject = stream;
  old?.getTracks().forEach((t) => t.stop());
  const track = stream.getVideoTracks()[0];
  track.onended = () => {
    if (media === stream) {
      stopCamera();
      toast("Kamera uzildi");
    }
  };
  try {
    await v.play();
  } catch (e) {
    if (media === stream) stopCamera();
    throw e;
  }
  if (attempt !== cameraAttempt) return;
  camera.on = true;
  updateCamera();
  listCameras();
}
async function listCameras() {
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput",
    );
    const select = $("#devices");
    if (!devices.length) return;
    const selected =
      stream?.getVideoTracks()[0]?.getSettings().deviceId || select.value;
    select.replaceChildren();
    devices.forEach((d, i) =>
      select.add(new Option(d.label || "Kamera " + (i + 1), d.deviceId)),
    );
    if (devices.some((d) => d.deviceId === selected)) select.value = selected;
  } catch {}
}
function startWire() {
  if (!camera.on || mutedVideo || !ticket || !online || !room) {
    if (videoWire) dropWire();
    return;
  }
  if (videoWire) return;
  if (pupil && !window.VideoDecoder) {
    $("#camMsg").textContent = "Video qo‘llanmaydi";
    return;
  }
  const wire = (videoWire = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/video/" +
      room.rid,
  ));
  wire.binaryType = "arraybuffer";
  wire.onopen = () => {
    if (wire !== videoWire) return;
    wire.send(ticket);
    if (pupil) wire.send($("#quality").value);
    else transmit(wire);
  };
  wire.onmessage = (e) => {
    if (videoWire !== wire) return;
    if (pupil) {
      if (wire.readyState === 1) wire.send("ok");
      decodeVideo(new Uint8Array(e.data), wire);
    } else mask = Number(e.data);
  };
  wire.onclose = () => {
    if (wire !== videoWire) return;
    dropWire();
    setTimeout(startWire, 1200);
  };
}
function transmit(wire) {
  const v = $("#localCamera");
  let ceiling = 0,
    nextStep = performance.now() + 1200;
  encoders = rates.map(([w, h, fps, bitrate], i) => {
    const cn = el("canvas");
    cn.width = w;
    cn.height = h;
    const o = {
      g: cn.getContext("2d", { alpha: false }),
      due: 0,
      seq: 0,
      force: true,
    };
    o.codec = new VideoEncoder({
      output: (chunk) => {
        if (videoWire !== wire || wire.readyState !== 1) return;
        if (wire.bufferedAmount > 9000 || ws?.bufferedAmount > 10000) {
          o.force = true;
          return;
        }
        const bytes = new Uint8Array(chunk.byteLength + 2);
        bytes[0] = i;
        bytes[1] = +(chunk.type === "key");
        chunk.copyTo(bytes.subarray(2));
        wire.send(bytes);
      },
      error: () => {
        if (wire === videoWire) {
          stopCamera();
          toast("Kamera kodlashda xato");
        }
      },
    });
    o.codec.configure({
      codec: "vp8",
      width: w,
      height: h,
      framerate: fps,
      bitrate,
      latencyMode: "realtime",
      bitrateMode: "variable",
    });
    return o;
  });
  videoTimer = setInterval(() => {
    if (!v.videoWidth || v.readyState < 2 || wire.readyState !== 1) return;
    const now = performance.now();
    if (wire.bufferedAmount > 7000 || ws?.bufferedAmount > 4000) {
      ceiling = Math.max(0, ceiling - 1);
      nextStep = now + 4500;
      if (wire.bufferedAmount > 12000 || ws?.bufferedAmount > 8000) return;
    } else if (now > nextStep) {
      ceiling = Math.min(ceiling + 1, 2);
      nextStep = now + 2400;
    }
    // Always send the base layer. Advertise the available ceiling via layer 0.
    const cap = Math.min(ceiling, Number($("#quality").value));
    if (wire.cap !== cap) {
      wire.send(new Uint8Array([3, cap, 0]));
      wire.cap = cap;
    }
    encoders.forEach((o, i) => {
      if (!(mask & (1 << i)) || i > cap) {
        o.force = true;
        return;
      }
      if (
        o.due > now ||
        o.codec.encodeQueueSize > 1 ||
        o.codec.state !== "configured"
      )
        return;
      const [w, h, fps] = rates[i];
      o.due = now + 1000 / fps - 4;
      const scale = Math.max(w / v.videoWidth, h / v.videoHeight);
      o.g.drawImage(
        v,
        (w - v.videoWidth * scale) / 2,
        (h - v.videoHeight * scale) / 2,
        v.videoWidth * scale,
        v.videoHeight * scale,
      );
      const frame = new VideoFrame(o.g.canvas, {
        timestamp: Math.round(now * 1000),
      });
      o.codec.encode(frame, { keyFrame: o.force || o.seq++ % fps === 0 });
      o.force = false;
      frame.close();
    });
  }, 20);
}
function decodeVideo(data, wire) {
  const layer = data[0],
    key = data[1];
  if (layer !== decLayer || !decoder || decoder.state !== "configured") {
    if (!key) return;
    if (decoder?.state === "configured") decoder.close();
    decLayer = layer;
    const codec = (decoder = new VideoDecoder({
      output: (f) => {
        if (decoder === codec) {
          const c = $("#remoteCamera");
          if (c.width !== f.displayWidth || c.height !== f.displayHeight) {
            c.width = f.displayWidth;
            c.height = f.displayHeight;
          }
          c.getContext("2d").drawImage(f, 0, 0);
          $("#camMsg").textContent = "";
        }
        f.close();
      },
      error: () => {
        if (videoWire === wire && wire.readyState === 1) wire.send("key");
      },
    }));
    codec.configure({ codec: "vp8", optimizeForLatency: true });
    cameraUI();
  }
  clock += Math.round(1000000 / rates[layer][2]);
  decoder.decode(
    new EncodedVideoChunk({
      type: key ? "key" : "delta",
      timestamp: clock,
      data: data.subarray(2),
    }),
  );
}
function setupCamera() {
  cameraUI();
  new ResizeObserver(() => {
    if (camera.on) cameraUI();
  }).observe($("#camAnchor"));
  $("#camButton").onclick = () => {
    cameraUI();
    if (!pupil) listCameras();
    $("#cameraSettings").showModal();
  };
  $("#camOn").onclick = async () => {
    const btn = $("#camOn");
    btn.disabled = true;
    try {
      if (pupil) {
        mutedVideo = !mutedVideo;
        cameraUI();
        startWire();
      } else if (camera.on) stopCamera();
      else await enableCamera($("#devices").value);
      $("#cameraSettings").close();
    } catch (e) {
      $("#camStatus").textContent =
        e.name === "NotAllowedError"
          ? "Brauzerdan kameraga ruxsat bering."
          : e.name === "NotFoundError"
            ? "Kamera topilmadi."
            : e.message;
    } finally {
      btn.disabled = false;
    }
  };
  $("#devices").onchange = async (e) => {
    if (camera.on)
      try {
        await enableCamera(e.target.value);
      } catch {
        $("#camStatus").textContent = "Tanlangan kamerani ochib bo‘lmadi";
        listCameras();
      }
  };
  $("#quality").onchange = (e) => {
    if (pupil && videoWire?.readyState === 1) videoWire.send(e.target.value);
  };
  document.querySelectorAll("[data-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        camera.mode = b.dataset.mode;
        updateCamera();
      }),
  );
  $("#round").onclick = () => {
    camera.round = true;
    updateCamera();
  };
  $("#box").onclick = () => {
    camera.round = false;
    updateCamera();
  };
  for (const [id, prop] of [
    ["#camSize", "size"],
    ["#railSize", "side"],
  ]) {
    $(id).oninput = (e) => {
      camera[prop] = +e.target.value;
      cameraUI();
    };
    $(id).onchange = announceCamera;
  }
  const box = $("#camera");
  let start = null,
    last = 0;
  box.onpointerdown = (e) => {
    if (watching() || camera.mode !== "float") return;
    box.setPointerCapture(e.pointerId);
    start = [e.clientX, e.clientY, camera.x, camera.y];
  };
  box.onpointermove = (e) => {
    if (!start) return;
    const p = $("#camAnchor");
    camera.x = clamp(
      start[2] +
        (e.clientX - start[0]) / Math.max(1, p.clientWidth - box.offsetWidth),
      0,
      1,
    );
    camera.y = clamp(
      start[3] +
        (e.clientY - start[1]) / Math.max(1, p.clientHeight - box.offsetHeight),
      0,
      1,
    );
    cameraUI();
    if (performance.now() - last > 75) {
      announceCamera();
      last = performance.now();
    }
  };
  box.onpointerup =
    box.onpointercancel =
    box.onlostpointercapture =
      () => {
        if (start) {
          start = null;
          announceCamera();
        }
      };
}
