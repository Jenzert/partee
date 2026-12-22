// v621: the lobby shows the route's record before the round starts, so the teams know what they are playing against.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3 }));
  await put("games/lrek1", { meta: { name: "Lørdagsgolf", host: "me", mode: "teams", status: "lobby", createdAt: Date.now(), holes },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", joinedAt: 2 } }, players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Ola", tid: "t2", joinedAt: 2 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.lrek1", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-lrek1"); await wait(1500);
  check(await p.locator(".rbrecord").count() === 0, "uten noen på topplista står det ingen rekord");
  const key = await p.evaluate(() => routeKey(data.G.holes));
  await put(`boards/${key}/old-t9`, { name: "Gamle travere", emoji: "🦉", avg: -1.25, n: 3, at: Date.now() - 864e5, gid: "old" });
  await p.reload(); await wait(2500);
  const t = await p.locator(".rbrecord").first().textContent().catch(() => "");
  check(/Rekorden dere skal slå: .*Gamle travere.*1,3/.test(t), "lobbyen viser rekorden dere skal slå: " + t);
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
