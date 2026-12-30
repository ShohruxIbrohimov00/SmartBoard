// Only the teacher application shell. No live requests, room URLs or documents.
const version = "smartboard-shell-45";
const files = [
  "/",
  "/web/board.css",
  "/web/manifest.webmanifest",
  "/web/icons/192.png",
  "/web/ui/style.css",
  "/web/ui/onest-latin-wght-normal.woff2",
  "/web/ui/onest-cyrillic-wght-normal.woff2",
  "/web/ui/board.js",
  "/web/ui/store.js",
  "/web/ui/teacher.js",
  ...[
    "state",
    "questions",
    "replay",
    "mp4",
    "board",
    "tablet",
    "geometry",
    "solids",
    "vertical",
    "camera",
    "notebook",
    "audio",
    "snap",
    "pcm",
    "account",
    "books",
    "ink",
    "planimetry",
    "draw",
    "graph",
    "plot",
    "sharp",
    "objects",
    "notes",
  ].map((s) => "/web/" + s + ".js"),
  ...["model.mjs", "pdf.min.mjs", "pdf.worker.min.mjs", "pdf-lib.min.js"].map(
    (s) => "/web/vendor/" + s,
  ),
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((cache) => cache.addAll(files))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("smartboard-shell-") && k !== version)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    !files.includes(url.pathname)
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(version);
      return (await c.match(url.pathname)) || fetch(e.request);
    })(),
  );
});
