// Partee service worker: lets the app open in a basement bar with no signal.
// Pages are network-first (so updates arrive at once), files are served from cache and refreshed behind the scenes.
// The database is never cached: unsent slurks wait in the app's own queue instead.
const CACHE = "partee-v2";
const SHELL = ["./", "index.html", "config.js", "qrcode.js", "icon.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const fonts = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (u.origin !== location.origin && !fonts) return;
  if (r.headers.get("accept")?.includes("text/event-stream")) return;
  if (/\.mp4$/.test(u.pathname) || r.headers.has("range")) return; // the rules film streams in byte ranges, which the cache cannot hold
  if (r.mode === "navigate") {
    // Only the app itself is kept as «index.html». Other pages (personvern.html) go straight to the network,
    // so opening them can never replace the app that opens offline.
    const app = /\/(index\.html)?$/.test(u.pathname);
    e.respondWith(fetch(r).then(res => { if (app && res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put("index.html", c)); } return res; })
      .catch(() => app ? caches.match("index.html").then(m => m || caches.match("./")) : caches.match(r)));
    return;
  }
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); } return res; });
    return hit ? (net.catch(() => {}), hit) : net;
  }));
});
