// v611: the open duel shows a tug-of-war: each side's average so far, how many are scored, and a marker leaning to the leader.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/dtug", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 600e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true, duel: { to: "t2", hole: 0, at: Date.now() - 5000 } }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t1", joinedAt: 2 }, p3: { name: "Ola", tid: "t2", joinedAt: 3 }, p4: { name: "Siri", tid: "t2", joinedAt: 4 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.dtug", '"t1"'); localStorage.setItem("pubgolf.duelin.dtug", "[]"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dtug"); await wait(1800);
  check(await p.locator(".dltug").count() === 0, "ingen dragkamp før noen har ført");
  await put("games/dtug/players/p1/scores", { 0: 2 }); await wait(1200);
  check(/Dere 2\s*1 av 2 ført/.test(await p.locator(".dltug").textContent()), "dragkampen viser vårt snitt så langt: " + await p.locator(".dltug").textContent());
  await put("games/dtug/players/p3/scores", { 0: 4 }); await wait(1500);
  const r = await p.evaluate(() => { const t = document.querySelector(".dltug"), bar = t.querySelector(".tgbar").getBoundingClientRect(), i = t.querySelector(".tgbar i").getBoundingClientRect(); return { cls: t.className, at: (i.left + i.width / 2 - bar.left) / bar.width, label: t.getAttribute("aria-label") }; });
  check(r.cls.includes("lus") && r.at > 0.6, "markøren heller mot laget som leder: " + JSON.stringify(r));
  check(/dere 2 i snitt, Gløgg 4 i snitt/.test(r.label), "skjermleseren får stillingen: " + r.label);
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(ow <= 0, "ingenting stikker ut: " + ow);
  if (SHOT) { await p.locator(".duelcard").scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + "/dragkamp.png" }); }
  await b.close(); process.exit(fails ? 1 : 0);
})();
