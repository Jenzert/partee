// A team that joins mid-round shows up on Lagtavla (v542): «Ny» tag, «starter nå», and its row slides in when it arrives on an open board.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now(), VW = +process.env.VW || 375;
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry", "Schouskjelleren"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const base = { meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: now - 3500e3, hole: 3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: now - 3400e3, hole: 0 } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: {}, joinedAt: 3 } } };
  await fetch(`${DB}/games/stavx.json`, { method: "PUT", body: JSON.stringify(base) });
  const b = await chromium.launch(), errs = [];
  const open = async (reduce) => {
    const ctx = await b.newContext({ viewport: { width: VW, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team.stavx", JSON.stringify("t1")); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-stavx"); await p.waitForTimeout(1200);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await p.waitForTimeout(700);
    return { p, ctx };
  };
  const row = (p, id) => p.evaluate(id => { const r = document.querySelector(`.stand[data-fk="t:${id}"]`); if (!r) return null; return { cls: r.className, tag: r.querySelector(".newtag")?.textContent || "", sc: r.querySelector(".sc>span:last-child")?.textContent, anim: getComputedStyle(r).animationName, txt: r.textContent }; }, id);
  let { p, ctx } = await open();
  let s2 = await row(p, "t2");
  check(s2 && !s2.tag && s2.sc === "ikke startet", "lag som var med fra start uten slurker: «ikke startet», ingen «Ny»");
  check(s2 && !/arrive/.test(s2.cls), "lag som var der fra før glir ikke inn");
  await fetch(`${DB}/games/stavx/teams/t4.json`, { method: "PUT", body: JSON.stringify({ name: "Sene Sjeler", emoji: "🦉", joinedAt: Date.now(), hole: 0 }) });
  await fetch(`${DB}/games/stavx/players/e.json`, { method: "PUT", body: JSON.stringify({ name: "Per", tid: "t4", team: "Sene Sjeler", scores: {}, joinedAt: Date.now() }) });
  await p.waitForFunction(() => document.querySelector('.stand[data-fk="t:t4"]'), null, { timeout: 6000 }).catch(() => {});
  let s4 = await row(p, "t4");
  check(s4 && s4.tag === "Ny" && s4.sc === "starter nå", "sent lag: «Ny» og «starter nå»");
  check(s4 && /arrive/.test(s4.cls) && s4.anim === "standin", "sent lag glir inn når det dukker opp på tavla");
  const fit = await p.evaluate(() => { const r = document.querySelector('.stand[data-fk="t:t4"]'), t = r.querySelector(".newtag").getBoundingClientRect(), sc = r.querySelector(".sc").getBoundingClientRect(); return t.right <= sc.left + 1 && t.width < 40; });
  check(fit, "«Ny»-merket er lite og kolliderer ikke med poengsummen");
  await p.waitForTimeout(1900); await p.evaluate(() => rerender()); await p.waitForTimeout(100);
  s4 = await row(p, "t4");
  check(s4 && !/arrive/.test(s4.cls) && s4.tag === "Ny", "etter innglidningen blir raden stående med «Ny», uten ny animasjon");
  await fetch(`${DB}/games/stavx/players/e/scores.json`, { method: "PUT", body: JSON.stringify({ 0: 3 }) });
  await p.waitForFunction(() => !document.querySelector('.stand[data-fk="t:t4"] .newtag'), null, { timeout: 6000 }).catch(() => {});
  s4 = await row(p, "t4");
  check(s4 && !s4.tag && s4.sc === "mot par", "når laget har ført første hull, forsvinner «Ny»");
  await ctx.close();
  await fetch(`${DB}/games/stavx/players/e/scores.json`, { method: "DELETE" });
  ({ p, ctx } = await open(true));
  s4 = await row(p, "t4");
  check(s4 && s4.tag === "Ny" && !/arrive/.test(s4.cls), "ved første visning glir ingen rader inn, men «Ny» står");
  check(s4 && s4.anim === "none", "redusert bevegelse: ingen animasjon");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
