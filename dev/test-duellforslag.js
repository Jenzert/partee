// v607: from the second bar, a team with its duel unused is offered one: the team on the same bar first.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/dfor", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 1800e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2, ready: true }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 0, joinedAt: 3, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 }, p3: { name: "Ola", tid: "t3", joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.dfor", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dfor"); await wait(1800);
  check(await p.locator(".duelnudge").count() === 0, "ikke noe forslag på første bar");
  await put("games/dfor/players/p1/scores", { 0: 2 }); await put("games/dfor/teams/t1", { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 1, ready: true, holeAt: Date.now() }); await wait(1500);
  await p.evaluate(() => { view.thole = 1; rerender(); }); await wait(400);
  check(await p.locator(".duelnudge").count() === 1, "på andre bar foreslår appen en duell");
  check(/Gløgg er på samme bar/.test(await p.locator(".duelnudge").textContent()), "laget på samme bar foreslås først: " + (await p.locator(".duelnudge strong").textContent().catch(() => "")));
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(ow <= 0, "ingenting stikker ut: " + ow);
  if (SHOT) { await p.locator(".duelnudge").scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + "/duellforslag.png" }); }
  await p.click("#dnno"); await wait(400);
  check(await p.locator(".duelnudge").count() === 0, "«Ikke nå» skjuler forslaget");
  await p.evaluate(() => { delete view.duelNo; rerender(); }); await wait(300);
  await p.click("#dnyes"); await wait(600);
  check(await p.locator("[data-duelto]").count() >= 1, "«Utfordre» åpner duellarket");
  await p.click('[data-duelto="t2"]'); await wait(1200);
  check(await p.locator(".duelnudge").count() === 0, "når duellen er brukt, forsvinner forslaget");
  await b.close(); process.exit(fails ? 1 : 0);
})();
