// v612: public leaderboard per route. A finished round posts each team's average against par; the board shows the
// route's top list, tonight's rows marked, and a live round shows the record to beat.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara", "Torggata Blå"].map(name => ({ name, drink: "Øl", par: 2 }));
  const teams = { t1: { name: "Skumtoppene", emoji: "🦊", hole: 4, done: true, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 4, done: true, joinedAt: 2 }, t3: { name: "Halvveis", emoji: "🐝", hole: 2, joinedAt: 3 } };
  const players = { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 1, 1: 2, 2: 2, 3: 1 } }, p2: { name: "Kari", tid: "t1", joinedAt: 2, scores: { 0: 2, 1: 2, 2: 1, 3: 2 } },
    p3: { name: "Ola", tid: "t2", joinedAt: 3, scores: { 0: 3, 1: 3, 2: 2, 3: 3 } }, p4: { name: "Siri", tid: "t3", joinedAt: 4, scores: { 0: 2, 1: 2 } } };
  await put("games/fin1", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 9e6, endedAt: Date.now() - 1e3, holes }, teams, players });
  const b = await chromium.launch();
  const W = +process.env.VW || 375;
  const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.fin1", '"t1"'); localStorage.setItem("pubgolf.team.live1", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-fin1"); await wait(1500);
  const key = await p.evaluate(() => routeKey(data.G.holes));
  // an older round on the same route set the record before tonight
  await put(`boards/${key}/old1-tx`, { name: "Gamle travere", emoji: "🦉", avg: -1, n: 3, at: Date.now() - 864e5 * 5, gid: "old1" });
  await p.goto(SITE + "#g-fin1"); await p.reload(); await wait(2500);
  const tab = await p.locator('[data-tab="board"]').count(); if (tab) { await p.click('[data-tab="board"]'); await wait(1500); }
  const bd = await get(`boards/${key}`) || {};
  const mine = Object.values(bd).filter(e => e.gid === "fin1");
  check(mine.length === 2, "de to lagene som spilte hele ruta havner på lista: " + mine.map(e => e.name));
  check(!mine.some(e => e.name === "Halvveis"), "laget som ikke ble ferdig, kommer ikke med");
  const sk = mine.find(e => e.name === "Skumtoppene");
  check(sk && sk.avg === -1.5 && sk.n === 2, "snittet mot par per spiller: " + JSON.stringify(sk));
  await p.locator("#routeboard").scrollIntoViewIfNeeded().catch(() => {});
  check(await p.locator("#routeboard").count() === 1, "tavla viser rutas toppliste");
  const rows = await p.locator(".rbrow").allTextContents();
  check(rows.length === 3 && /Skumtoppene/.test(rows[0]) && /Gamle travere/.test(rows[1]) && /Gløgg/.test(rows[2]), "færrest slurker øverst: " + rows.map(r => r.slice(0, 18)).join(" | "));
  check((await p.locator(".rbrow.ours").count()) === 2 && /I kveld/.test(rows[0]), "kveldens lag er merket «I kveld»");
  check(/Ny rekord på ruta/.test(await p.locator(".rboard").textContent()), "ny rekord blir feiret");
  await p.reload(); await wait(2500);
  check(Object.values(await get(`boards/${key}`) || {}).length === 3, "lista får ikke dobbeltlinjer når siden lastes på nytt");
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  if (SHOT) { await p.locator("#routeboard").scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + "/toppliste.png" }); }
  // a new round on the same route sees the record to beat while it plays
  await put("games/live1", { meta: { name: "Lørdagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 6e5, holes }, teams: { t1: { name: "Nye", emoji: "🐙", hole: 0, joinedAt: 1, ready: true } }, players: { p9: { name: "Per", tid: "t1", joinedAt: 1 } } });
  await p.goto(SITE + "#g-live1"); await wait(2000);
  if (await p.locator('[data-tab="board"]').count()) { await p.click('[data-tab="board"]'); await wait(1500); }
  const rec = await p.locator(".rbrecord").first().textContent().catch(() => "");
  check(/Rekorden på denne ruta: .*Skumtoppene/.test(rec) && /1,5/.test(rec), "en ny runde ser rekorden: " + rec);
  check(Object.values(await get(`boards/${key}`) || {}).length === 3, "en runde som pågår, legger ikke inn noe");
  await b.close(); process.exit(fails ? 1 : 0);
})();
