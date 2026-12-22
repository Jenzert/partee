// Personvernsiden som App Store lenker til: leselig på 375 px i lys og mørk modus, med lenker som virker.
// Service workeren lagrer bare selve appen som «index.html», så å åpne personvern.html kan ikke bytte ut appen uten nett.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs"), path = require("path"), vm = require("vm");
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const scheme of ["light", "dark"]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, colorScheme: scheme }), p = await ctx.newPage();
    await p.goto("http://localhost:8080/personvern.html"); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const parse = s => s.match(/[\d.]+/g).map(Number), lum = ([r, g, bb]) => { const f = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(bb); };
      const bg = parse(getComputedStyle(document.querySelector(".card")).backgroundColor);
      const worst = Math.min(...[...document.querySelectorAll("p, li, h1, h2, small, a")].map(e => { const L1 = lum(parse(getComputedStyle(e).color)), L2 = lum(bg); return (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); }));
      return { worst, over: document.documentElement.scrollWidth > innerWidth, t: document.body.innerText, links: [...document.querySelectorAll("a")].map(a => a.href) };
    });
    ok(r.worst >= 4.5, `${scheme === "light" ? "lys" : "mørk"}: all tekst holder kontrastkravet (laveste ${r.worst.toFixed(1)})`);
    ok(!r.over, `${scheme === "light" ? "lys" : "mørk"}: ingenting renner over på 375 px`);
    if (scheme === "light") {
      ok(["Hva som lagres", "Posisjon", "Kamera", "Slette", "Hjelp og kontakt", "over 18"].every(k => r.t.includes(k)), "siden dekker lagring, posisjon, kamera, sletting, kontakt og alder");
      ok(r.links.length && r.links.every(h => h.startsWith("https://")), "kontaktlenken er https");
    }
    await ctx.close();
  }
  await b.close();
  // Run sw.js's fetch handler against fake caches to see what gets stored under «index.html».
  const stored = {}, handlers = {};
  const self = { addEventListener: (n, f) => handlers[n] = f, skipWaiting() {}, clients: { claim() {} } };
  const caches = { open: async () => ({ put: (k, v) => { stored[typeof k === "string" ? k : k.url] = v; }, addAll: async () => {} }), match: async () => undefined, keys: async () => [] };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8"), { self, caches, location: { origin: "https://jenzert.github.io" }, URL, fetch: async () => ({ ok: true, clone() { return this; } }), Promise, console });
  const nav = async url => { let pr; handlers.fetch({ request: { url, method: "GET", mode: "navigate", headers: { get: () => "", has: () => false } }, respondWith: x => pr = x }); await pr; await new Promise(r => setTimeout(r, 10)); };
  await nav("https://jenzert.github.io/partee/personvern.html");
  ok(!stored["index.html"], "å åpne personvern.html lagres ikke som appen");
  await nav("https://jenzert.github.io/partee/");
  ok(!!stored["index.html"], "selve appen lagres fortsatt for bruk uten nett");
  console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
