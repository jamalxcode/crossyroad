// Chicken Cross service worker: the game works offline after the first visit.
// Pages: network first (so updates show up straight away), cached copy when offline.
// Models, textures and libraries: served from cache at once and refreshed in the background.
// V must match the ?v= on the scripts and stylesheet in index.html (a test checks this). Change it on every release:
// installed copies then fetch the new code and assets instead of mixing old files with the new page.
const V = "2026-12-12e";
const CACHE = "chicken-" + V;
const CORE = [
  "./", "index.html", "manifest.webmanifest", `css/style.css?v=${V}`,
  ...["engine", "models", "characters", "audio", "world", "ui", "game"].map(n => `js/${n}.js?v=${V}`),
  "lib/three.min.js", "lib/GLTFLoader.js", "lib/RGBELoader.js",
  "models/chicken/chicken.glb", "models/rail/log.glb", "models/rail/train.glb",
  "hdri/sky_1k.hdr", "hdri/sky_2k.jpg",
  "icons/icon-192.png", "icons/favicon-64.png",
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;   // analytics and other sites go straight to the network
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
