// Tiny stand-in for Firebase Realtime Database REST + EventSource streaming, for local tests.
const http = require("http");
let root = null; const listeners = new Set();
const segs = p => p.split("/").filter(Boolean);
const prune = v => { // RTDB drops nulls and empty objects
  if (v === null || typeof v !== "object") return v;
  const o = {}; Object.entries(v).forEach(([k, x]) => { const y = prune(x); if (y !== null && y !== undefined && !(typeof y === "object" && !Object.keys(y).length)) o[k] = y; });
  return Object.keys(o).length ? o : null;
};
const out = v => { // integer-keyed objects come back as arrays, like RTDB
  if (v === null || typeof v !== "object") return v;
  const keys = Object.keys(v);
  if (keys.length && keys.every(k => /^(0|[1-9]\d*)$/.test(k)) && Math.max(...keys.map(Number)) < 2 * keys.length) {
    const a = []; keys.forEach(k => a[+k] = out(v[k])); for (let i = 0; i < a.length; i++) if (a[i] === undefined) a[i] = null; return a;
  }
  return Object.fromEntries(keys.map(k => [k, out(v[k])]));
};
const get = p => segs(p).reduce((t, s) => t && typeof t === "object" ? t[s] ?? null : null, root);
function set(p, v) {
  const s = segs(p); v = prune(v);
  if (!s.length) { root = v; return; }
  root = root && typeof root === "object" ? root : {};
  let t = root;
  s.slice(0, -1).forEach(k => { if (!t[k] || typeof t[k] !== "object") t[k] = {}; t = t[k]; });
  if (v === null) delete t[s[s.length - 1]]; else t[s[s.length - 1]] = v;
  root = prune(root);
}
function notify(p) {
  const ps = segs(p);
  listeners.forEach(l => {
    const ls = segs(l.path);
    if (ps.slice(0, ls.length).join("/") === ls.join("/")) send(l, "/" + ps.slice(ls.length).join("/"), get(p));
    else if (ls.slice(0, ps.length).join("/") === ps.join("/")) send(l, "/", get(l.path));
  });
}
let hang = false; // v625: /__hang drops writes without an answer, like a phone on one bar of signal
const send = (l, path, data) => l.muted || l.res.write(`event: put\ndata: ${JSON.stringify({ path, data: out(data) })}\n\n`);
const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.end();
  const u = new URL(req.url, "http://x"), p = u.pathname.replace(/\.json$/, "");
  if (u.pathname === "/__reset") { root = null; return res.end("ok"); }
  if (u.pathname === "/__dump") return res.end(JSON.stringify(root));
  if (u.pathname === "/__mute") { listeners.forEach(l => l.muted = true); return res.end("ok"); } // streams that look open but carry nothing
  if (u.pathname === "/__hang") { hang = u.searchParams.get("on") !== "0"; return res.end("ok"); }
  if (u.pathname === "/__kill") { listeners.forEach(l => l.res.destroy()); listeners.clear(); return res.end("ok"); }
  if (req.method === "GET" && (req.headers.accept || "").includes("text/event-stream")) {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const l = { path: p, res }; listeners.add(l); send(l, "/", get(p));
    req.on("close", () => listeners.delete(l)); return;
  }
  if (req.method === "GET") return res.end(JSON.stringify(out(get(p))));
  if (hang) return; // never answered
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const delay = +(process.env.DELAY || 0);
    setTimeout(() => {
      if (req.method === "PUT") { set(p, JSON.parse(body)); notify(p); res.end(body); }
      else if (req.method === "DELETE") { set(p, null); notify(p); res.end("null"); }
      else if (req.method === "PATCH") { const v = JSON.parse(body); Object.entries(v).forEach(([k, x]) => set(p + "/" + k, x)); notify(p); res.end(body); }
      else { res.statusCode = 405; res.end(); }
    }, delay);
  });
});
// Firebase sends a keep-alive on every stream about every 30 s
setInterval(() => listeners.forEach(l => l.muted || l.res.write("event: keep-alive\ndata: null\n\n")), +(process.env.KA || 30000));
server.listen(+process.argv[2] || 9000, () => console.log("mockdb on", server.address().port));
