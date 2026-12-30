"use strict";
// The teacher's own picture, for a screen recorder to see. It is never sent to anybody.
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
  cameraAttempt = 0;
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
function cameraUI() {
  const frame = $("#camera"),
    side = camera.mode === "side",
    visible = camera.on && !pupil;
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
  ui.set({
    cam: { ...camera },
    camVisible: visible,
    camStatus: "Kamera faqat shu ekranda ko‘rinadi va o‘quvchilarga uzatilmaydi. Ekran yozuvi uchun.",
  });
}
function stopCamera() {
  cameraAttempt++;
  camera.on = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $("#localCamera").srcObject = null;
  cameraUI();
}
async function enableCamera(device) {
  const attempt = ++cameraAttempt;
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error("Kamera uchun HTTPS yoki localhost kerak");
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
  cameraUI();
  listCameras();
}
async function listCameras() {
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput",
    );
    if (!devices.length) return;
    const wanted =
        stream?.getVideoTracks()[0]?.getSettings().deviceId || ui.state.device,
      list = devices.map((d, i) => ({
        id: d.deviceId,
        name: d.label || "Kamera " + (i + 1),
      }));
    ui.set({
      devices: list,
      device: list.some((d) => d.id === wanted) ? wanted : list[0].id,
    });
  } catch {}
}
function openCamera() {
  cameraUI();
  listCameras();
  ui.open("camera");
}
async function pressCamera() {
  ui.set({ camBusy: true });
  try {
    if (camera.on) stopCamera();
    else await enableCamera(ui.state.device);
    ui.close("camera");
  } catch (e) {
    ui.set({
      camStatus:
        e.name === "NotAllowedError"
          ? "Brauzerdan kameraga ruxsat bering."
          : e.name === "NotFoundError"
            ? "Kamera topilmadi."
            : e.message,
    });
  } finally {
    ui.set({ camBusy: false });
  }
}
async function chooseCamera(device) {
  ui.set({ device });
  if (!camera.on) return;
  try {
    await enableCamera(device);
  } catch {
    ui.set({ camStatus: "Tanlangan kamerani ochib bo‘lmadi" });
    listCameras();
  }
}
function changeCamera(patch) {
  Object.assign(camera, patch);
  cameraUI();
}
function setupCamera() {
  cameraUI();
  new ResizeObserver(() => {
    if (camera.on) cameraUI();
  }).observe($("#camAnchor"));
  const box = $("#camera");
  let start = null;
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
  };
  box.onpointerup =
    box.onpointercancel =
    box.onlostpointercapture =
      () => (start = null);
}
