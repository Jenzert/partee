// v610: in the prize-giving a team that won its duel shows «⚔️ Vant duellen» under its name, like an award.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/dpre", { meta: { name: "Fredagsgolf", host: "me", mode: "teams", status: "done", startedAt: Date.now() - 3 * 3600e3, endedAt: Date.now() - 20e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 2, done: true, joinedAt: 2, duel: { to: "t1", hole: 1, at: 1 } }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 2, done: true, joinedAt: 3, duel: { to: "t1", hole: 0, at: 1 } } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([3, 3, 3]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([2, 2, 2]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([2, 3, 2]), joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dpre"); await wait(2000);
  const seen = new Set();
  for (let k = 0; k < 10 && !(await p.locator("#cerclose").count()); k++) { (await p.locator(".wawards").allTextContents()).forEach(t => seen.add(t)); await p.locator(".ceremony").click({ position: { x: 20, y: 20 } }); await wait(900); }
  (await p.locator(".wawards").allTextContents()).forEach(t => seen.add(t));
  const all = [...seen].join(" | ");
  check(/Vant duellen/.test(all), "duellvinnerne får «Vant duellen» i premieutdelingen: " + all);
  check(!/Vant 2 dueller/.test(all), "hvert lag teller sine egne dueller");
  await b.close(); process.exit(fails ? 1 : 0);
})();
