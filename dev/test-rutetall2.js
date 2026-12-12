// Rute-fanens tallrad: uten kartposisjoner viser den slurkene til laget i stedet for en tom strek, med posisjoner viser den hvor langt dere har gått.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const mk = pos => [["Tilt", 3, 59.9139, 10.7522], ["Boca", 2, 59.9160, 10.7590], ["Sara", 2, 59.9180, 10.7600]].map(([name, par, lat, lon]) => ({ name, drink: "Pils", par, ...(pos ? { lat, lon } : {}) }));
  const game = pos => ({ meta: { name: "Rute", createdAt: Date.now(), holes: mk(pos), mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3, 1: 2 }, joinedAt: 1 }, p2: { name: "Siri", tid: "t1", scores: { 0: 4, 1: 1 }, joinedAt: 1 }, p3: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
  await put("games/rtnopos", game(false)); await put("games/rtpos", game(true));
  const b = await chromium.launch(), errs = [];
  for (const gid of ["rtnopos", "rtpos"]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    await p.click('[data-tab="route"]'); await wait(800);
    const st = await p.evaluate(() => [...document.querySelectorAll(".statrow.live .stat")].map(s => s.innerText.replace(/\s+/g, " ").trim()));
    if (gid === "rtnopos") {
      check(!st.some(t => /^– /.test(t)), "uten kart: ingen tom strek i tallraden " + JSON.stringify(st));
      check(st.some(t => t.toLowerCase() === "10 slurker"), "uten kart: viser lagets 10 slurker");
    } else check(st.some(t => / (m|km) gått$/i.test(t)), "med kart: viser hvor langt dere har gått " + JSON.stringify(st));
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
