// «Lagene» midt i en runde med fem lag: kortene står i plassrekkefølge (1. plass først, delte plasser i den rekkefølgen
// de ble med), og en kode lengre enn fem tegn holder seg inne i billetten på 375 og 320 px.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry", "Bohemen"].map(name => ({ name, drink: "Pils", par: 3 }));
  const T = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Par-ty People", "🦄"], ["Birdiebanden", "🐦"]], teams = {}, players = {};
  const holeOf = [2, 3, 2, 1, 3];
  T.forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: holeOf[k] }; [0, 1].forEach(j => { players["p" + k + j] = { name: "S" + k + j, tid: "t" + (k + 1), team: name, scores: Object.fromEntries([...Array(holeOf[k])].map((_, h) => [h, 3 + ((k + h) % 3) - 1])), joinedAt: j }; }); });
  await fetch(DB + "/games/lagene5.json", { method: "PUT", body: JSON.stringify({ meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players }) });
  const b = await chromium.launch();
  for (const W of [375, 320]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 667 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.lagene5", '"t1"'); localStorage.setItem("pubgolf.tip", "true"); });
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-lagene5"); await wait(1800); await p.click("[data-tab=teams]"); await wait(1200);
    const r = await p.evaluate(() => {
      const places = [...document.querySelectorAll(".lteams .lteam")].map(c => { const m = c.innerText.match(/(\d)\. plass/i); return m ? +m[1] : 99; });
      const tk = document.querySelector(".ticket").getBoundingClientRect(), tiles = [...document.querySelectorAll(".codetiles span")].map(s => s.getBoundingClientRect());
      return { places, inside: tiles.every(t => t.left >= tk.left && t.right <= tk.right), over: document.documentElement.scrollWidth > innerWidth };
    });
    ok(r.places.length === 5 && r.places.every((v, k) => k === 0 || v >= r.places[k - 1]), `${W}px: lagene står i plassrekkefølge (${r.places.join(", ")})`);
    ok(r.inside && !r.over, `${W}px: koden på sju tegn holder seg inne i billetten`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
