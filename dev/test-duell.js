// v600: lagdueller. A team challenges another on its current hole; fewest sips per player there wins −1 on the board.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/duel", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 600e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 0, joinedAt: 3, ready: true }, t4: { name: "Tomt lag", emoji: "🐝", hole: 0, joinedAt: 4 } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t1", joinedAt: 2 }, p3: { name: "Ola", tid: "t2", joinedAt: 3 }, p4: { name: "Siri", tid: "t3", joinedAt: 4 } } });
  const b = await chromium.launch();
  const W = +process.env.VW || 375;
  const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.duel", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-duel"); await wait(2000);
  check(await p.locator("#duelbtn").count() === 1, "hullet har knappen «Utfordre et lag»");
  await p.click("#duelbtn"); await wait(600);
  const opts = await p.locator("[data-duelto]").allTextContents();
  check(opts.length === 2 && opts.some(t => t.includes("Gløgg")) && opts.some(t => t.includes("Pilsfolket")), "arket viser de to andre lagene med spillere: " + opts.length);
  check(/færrest slurker/i.test(await p.locator(".duelbox").textContent()), "arket forklarer hvordan duellen vinnes");
  if (SHOT) await p.screenshot({ path: SHOT + "/duell-ark.png" });
  await p.click('[data-duelto="t2"]'); await wait(1200);
  const d = await get("games/duel/teams/t1/duel");
  check(d && d.to === "t2" && d.hole === 0, "duellen lagres på laget: " + JSON.stringify(d));
  const feed = Object.values(await get("games/duel/feed") || {});
  check(feed.some(f => /Skumtoppene utfordret Gløgg/.test(f.text)), "avisa får vite om utfordringen");
  check(await p.locator("#duelbtn").count() === 0, "knappen forsvinner når laget har brukt duellen sin");
  check(await p.locator(".duelcard").count() === 1 && /Gløgg/.test(await p.locator(".duelcard").textContent()), "duellkortet står på hullet");
  if (SHOT) await p.screenshot({ path: SHOT + "/duell-kort.png" });
  await put("games/duel/players/p3/scores", { 0: 3 }); await wait(1200);
  check(/Gløgg tok 3 i snitt\. Slå det!/.test(await p.locator(".duelcard").textContent()), "kortet viser hva motstanderen tok: " + (await p.locator(".duelcard .small").textContent()));
  await put("games/duel/players/p1/scores", { 0: 2 }); await put("games/duel/players/p2/scores", { 0: 3 }); await wait(1500);
  check(await p.locator(".duelcard.won").count() === 1, "kortet sier at dere vant");
  check(/2,5/.test(await p.locator(".duelcard").textContent()), "kortet viser snittet med komma");
  const st = await p.evaluate(() => { const r = standings(data.G).teamRows.find(r => r.tm.id === "t1"); return { bonus: r.bonus, duels: r.duels }; });
  check(st.bonus === 1 && st.duels === 1, "vinneren får −1 på tavla: " + JSON.stringify(st));
  await wait(800);
  const feed2 = Object.values(await get("games/duel/feed") || {}).filter(f => /vant duellen/.test(f.text));
  check(feed2.length === 1 && /Skumtoppene vant duellen mot Gløgg/.test(feed2[0].text), "avisa melder vinneren én gang: " + feed2.map(f => f.text));
  check(/Dueller:\n⚔️ Skumtoppene slo Gløgg/.test(await p.evaluate(() => resultText(data.G))), "resultatteksten tar med duellen");
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut på siden: " + ow);
  if (SHOT) await p.screenshot({ path: SHOT + "/duell-vant.png" });
  // the other side: Gløgg sees it lost
  const p2 = await ctx.newPage(); await p2.addInitScript(() => localStorage.setItem("pubgolf.team.duel", '"t2"'));
  await p2.goto(SITE + "#g-duel"); await wait(2000);
  check(/Skumtoppene vant duellen/.test(await p2.locator(".duelcard").textContent().catch(() => "")), "det tapende laget ser resultatet");
  // a tie gives nobody the stroke
  await put("games/duel/players/p3/scores", { 0: 2 }); await put("games/duel/players/p2/scores", { 0: 2 }); await wait(1500);
  const st2 = await p.evaluate(() => standings(data.G).teamRows.find(r => r.tm.id === "t1").bonus);
  check(st2 === 0 && await p.locator(".duelcard.tie").count() === 1, "uavgjort gir ingen −1");
  await b.close(); process.exit(fails ? 1 : 0);
})();
