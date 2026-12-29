// One 40 ms mono Opus packet per binary WebSocket message.
const audioConfig = { codec: "opus", sampleRate: 48000, numberOfChannels: 1 };
let mic = null,
  receiver = null;
async function startMic(deliver, failed) {
  if (!window.isSecureContext || !navigator.mediaDevices)
    throw Error("Mikrofon uchun HTTPS yoki localhost kerak.");
  const config = {
    ...audioConfig,
    bitrate: 24000,
    opus: { frameDuration: 40000, signal: "voice" },
  };
  if (
    !window.AudioEncoder ||
    !(await AudioEncoder.isConfigSupported(config)).supported
  )
    throw Error(
      "Mikrofon uchun Chrome yoki Edge yangilangan versiyasini oching.",
    );
  const ctx = new AudioContext({ sampleRate: 48000 });
  const m = (mic = { ctx });
  try {
    await ctx.resume();
    m.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
      },
      video: false,
    });
    if (m !== mic) {
      m.stream.getTracks().forEach((t) => t.stop());
      return;
    }
    m.stream.getAudioTracks()[0].onended = () => failed("Mikrofon uzildi");
    m.codec = new AudioEncoder({
      output: (chunk) => {
        if (mic !== m) return;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        deliver(data);
      },
      error: () => failed("Ovozni kodlab bo‘lmadi"),
    });
    m.codec.configure(config);
    const source = ctx.createMediaStreamSource(m.stream);
    await ctx.audioWorklet.addModule("/web/pcm.js");
    m.node = new AudioWorkletNode(ctx, "capture");
    let ts = 0;
    m.node.port.onmessage = (e) => {
      if (mic !== m || m.codec.state !== "configured") return;
      const f = new AudioData({
        format: "f32",
        numberOfChannels: 1,
        numberOfFrames: 1920,
        sampleRate: 48000,
        timestamp: ts,
        data: e.data,
      });
      ts += 40000;
      if (m.codec.encodeQueueSize < 5) m.codec.encode(f);
      f.close();
    };
    source.connect(m.node).connect(ctx.destination);
  } catch (e) {
    stopMic();
    throw e;
  }
}
function stopMic() {
  const m = mic;
  mic = null;
  if (!m) return;
  m.stream?.getTracks().forEach((t) => t.stop());
  m.node?.disconnect();
  if (m.codec?.state === "configured") m.codec.close();
  m.ctx.close();
}
async function listen(failed) {
  if (
    !window.AudioDecoder ||
    !(await AudioDecoder.isConfigSupported(audioConfig)).supported
  )
    throw Error(
      "Ovoz uchun HTTPS orqali yangilangan Chrome yoki Edge brauzerida kiring.",
    );
  const ctx = new AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  const r = (receiver = { ctx, ts: 0, next: 0 });
  r.codec = new AudioDecoder({
    output: (f) => {
      try {
        if (receiver !== r || r.next > ctx.currentTime + 0.55) return;
        const samples = ctx.createBuffer(1, f.numberOfFrames, f.sampleRate);
        f.copyTo(samples.getChannelData(0), {
          planeIndex: 0,
          format: "f32-planar",
        });
        const node = ctx.createBufferSource();
        node.buffer = samples;
        node.connect(ctx.destination);
        if (r.next < ctx.currentTime + 0.008) r.next = ctx.currentTime + 0.13;
        node.start(r.next);
        r.next += samples.duration;
      } finally {
        f.close();
      }
    },
    error: () => failed("Ovozni qayta yoqing"),
  });
  r.codec.configure(audioConfig);
}
function hear(data) {
  const r = receiver;
  if (!r || r.codec.state !== "configured" || r.codec.decodeQueueSize > 8)
    return;
  r.codec.decode(
    new EncodedAudioChunk({
      type: "key",
      timestamp: r.ts,
      duration: 40000,
      data,
    }),
  );
  r.ts += 40000;
}
function silence() {
  if (receiver) {
    if (receiver.codec.state !== "closed") receiver.codec.close();
    receiver.ctx.close();
    receiver = null;
  }
}
