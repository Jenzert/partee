// The line under «Dere leder!» (v546): where the other teams are on the route, in full words; wraps instead of «…» at 320 px; flashes once when it changes.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const game = hs => ({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: Object.fromEntries(hs.map((h, k) => ["t" + (k + 1), { name: ["Bogeybanden", "Slurkene", "Par-tyene", "Sene Sjeler"][k], emoji: ["🐸", "🦊", "🐙", "🦉"][k], joinedAt: k + 1, hole: h }])),
    players: Object.fromEntries(hs.map((h, k) => ["p" + k, { name: ["Jens", "Ola", "Kari", "Per"][k], tid: "t" + (k + 1), team: "x", scores: Object.fromEntries([...Array(Math.max(1, h)).keys()].map(i => [i, k === 0 ? 2 : 4])), joinedAt: k + 1 }])) });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, hs, vw = 375, reduce) => {
    await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify(game(hs)) });
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify("t1")); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400);
    return { p, ctx };
  };
  const line = p => p.evaluate(() => { const w = document.querySelector(".rival .rwhere"); if (!w) return null; const r = w.getBoundingClientRect(), riv = document.querySelector(".rival").getBoundingClientRect(), sc = document.querySelector(".rival .tscore").getBoundingClientRect();
    return { t: w.textContent, cut: w.scrollWidth > w.clientWidth + 1, chg: w.classList.contains("chg"), anim: getComputedStyle(w).animationName, inside: r.bottom <= riv.bottom + 1 && r.right <= sc.left + 1 }; });
  const cases = [[[1, 0], "1 lag bak dere på ruta"], [[1, 3, 2], "2 lag foran dere på ruta"], [[2, 2], "Det andre laget er på samme bar"], [[2, 2, 2], "Alle lagene er på samme bar"], [[2, 3, 1], "1 lag foran og 1 bak dere"], [[2, 3, 2, 1], "1 lag foran, 1 på samme bar og 1 bak dere"]];
  for (const [hs, want] of cases) { const { p, ctx } = await open("rutl" + hs.join(""), hs); const l = await line(p); check(l && l.t === want, `lag på hull ${hs.map(h => h + 1).join("/")}: «${l?.t}»`); await ctx.close(); }
  let { p, ctx } = await open("rutlw", [2, 3, 2, 1], 320);
  let l = await line(p);
  check(l && !l.cut && l.inside, "320 px: den lengste linjen brytes i stedet for å kuttes, og holder seg inne i linjen");
  check(l && !l.chg, "ingen blink når siden åpnes");
  await ctx.close();
  ({ p, ctx } = await open("rutlc", [2, 3, 1]));
  await fetch(`${DB}/games/rutlc/teams/t3/hole.json`, { method: "PUT", body: "2" });
  await p.waitForFunction(() => /samme bar/.test(document.querySelector(".rival .rwhere")?.textContent || ""), null, { timeout: 6000 }).catch(() => {});
  l = await line(p);
  check(l && l.t === "1 lag foran og 1 på samme bar" && l.chg && l.anim === "rwchg", "et lag tar dere igjen: linjen skifter og blinker gull én gang");
  await p.waitForTimeout(1600); await p.evaluate(() => rerender());
  l = await line(p);
  check(l && !l.chg, "blinket går over");
  await ctx.close();
  ({ p, ctx } = await open("rutlr", [2, 3, 1], 375, true));
  await fetch(`${DB}/games/rutlr/teams/t3/hole.json`, { method: "PUT", body: "2" });
  await p.waitForFunction(() => /samme bar/.test(document.querySelector(".rival .rwhere")?.textContent || ""), null, { timeout: 6000 }).catch(() => {});
  l = await line(p);
  check(l && /samme bar/.test(l.t) && l.anim === "none", "redusert bevegelse: teksten skifter uten blink");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
