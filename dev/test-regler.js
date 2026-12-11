// Launch check: everything the app writes in a busy night fits database.rules.json, and a missing or deleted round is handled calmly.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const { execFileSync } = require("child_process");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  // 1. Play a few nights through the real app (host takeover, photos, votes, double taps, a late guest), then read every round back.
  for (const t of ["vert", "dobbel", "sen", "lagbilde", "bilder"]) { try { execFileSync("node", [__dirname + "/test-" + t + ".js"], { stdio: "ignore", timeout: 240000 }); } catch {} }
  const all = await fetch(`${DB}/games.json`).then(r => r.json()) || {};
  const rules = JSON.parse(require("fs").readFileSync(__dirname + "/../database.rules.json", "utf8")).rules.games.$gid;
  const allowed = Object.keys(rules).filter(k => !k.startsWith(".") && !k.startsWith("$"));
  const bad = [];
  for (const [gid, g] of Object.entries(all)) {
    if (!/^[a-z0-9]{4,12}$/.test(gid)) bad.push(`${gid}: koden passer ikke`);
    for (const k of Object.keys(g)) if (!allowed.includes(k)) bad.push(`${gid}/${k}: ikke tillatt`);
    const m = g.meta || {};
    if (!m.name || !m.createdAt) bad.push(`${gid}/meta mangler name/createdAt`);
    if (typeof m.name === "string" && m.name.length > 80) bad.push(`${gid}/meta.name for langt`);
    if (m.status && !/^(lobby|live|done)$/.test(m.status)) bad.push(`${gid}/meta.status ${m.status}`);
    for (const c of ["teams", "players"]) for (const [id, v] of Object.entries(g[c] || {})) if (!v || typeof v.name !== "string" || v.name.length > 80) bad.push(`${gid}/${c}/${id}: navn`);
    for (const [id, f] of Object.entries(g.feed || {})) if (!f || f.at == null || typeof f.text !== "string" || f.text.length > 140) bad.push(`${gid}/feed/${id}`);
    for (const [id, p] of Object.entries(g.photos || {})) if (!p || typeof p.img !== "string" || !p.img.startsWith("data:image/") || p.img.length >= 200000) bad.push(`${gid}/photos/${id}: ${p?.img?.length}`);
  }
  const n = Object.keys(all).length, pics = Object.values(all).reduce((s, g) => s + Object.keys(g.photos || {}).length, 0);
  check(n >= 4 && pics >= 3, `spilte ${n} runder med ${pics} bilder gjennom appen`);
  check(!bad.length, "alt appen skrev passer med database.rules.json " + bad.slice(0, 6).join(" | "));
  // 2. A code that doesn't exist, an empty one, and a round deleted while it's open.
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => localStorage.setItem("pubgolf.tip", "true"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-finnesikke"); await wait(2500);
  const t1 = await p.evaluate(() => document.querySelector("#app").innerText);
  check(/finner|fant|finnes|ikke/i.test(t1) && !/undefined|null|NaN/.test(t1), "ukjent kode gir en forståelig melding: «" + t1.trim().replace(/\s+/g, " ").slice(0, 80) + "»");
  await p.goto("http://localhost:8080/#g-"); await wait(1500);
  const t2 = await p.evaluate(() => document.querySelector("#app").innerText);
  check(t2.trim().length > 20 && !/undefined|null|NaN/.test(t2), "tom kode viser forsiden eller en melding, ikke en tom side");
  await fetch(`${DB}/games/slettx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Slettes", createdAt: Date.now(), holes: [{ name: "Tilt", drink: "Pils", par: 3 }], mode: "teams", status: "live", host: "x", awards: [] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1 } }, players: { p1: { name: "Jens", tid: "t1", scores: {}, joinedAt: 1 } } }) });
  await p.goto("http://localhost:8080/#g-slettx"); await wait(1800);
  await fetch(`${DB}/games/slettx.json`, { method: "DELETE" }); await wait(2500);
  const t3 = await p.evaluate(() => document.querySelector("#app").innerText);
  check(!/undefined|NaN/.test(t3) && t3.trim().length > 20, "en runde som slettes mens den er åpen gir ingen tom eller rar side: «" + t3.trim().replace(/\s+/g, " ").slice(0, 80) + "»");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
