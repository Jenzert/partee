// v603: the challenged team gets a sheet (once), and the board lists the duels while the round is on.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/dvar", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 600e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p3: { name: "Ola", tid: "t2", joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.dvar", '"t2"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dvar"); await wait(1800);
  check(await p.locator(".duelalert").count() === 0, "ingen varsel uten duell");
  await put("games/dvar/teams/t1/duel", { to: "t2", hole: 0, at: Date.now() }); await wait(1500);
  check(await p.locator(".duelalert").count() === 1, "laget som blir utfordret får et ark");
  check(/Skumtoppene utfordrer dere/.test(await p.locator(".duelalert").textContent()), "arket sier hvem som utfordrer");
  if (SHOT) await p.screenshot({ path: SHOT + "/duelvarsel.png" });
  await p.click("#daok"); await wait(600);
  check(await p.locator(".duelalert").count() === 0, "«Vi tar den!» lukker arket");
  await p.reload(); await wait(1800);
  check(await p.locator(".duelalert").count() === 0, "arket kommer ikke igjen");
  await p.click("button[data-tab=board]"); await wait(800);
  check(await p.locator(".duellist .dlrow").count() === 1 && /Ikke spilt ennå/.test(await p.locator(".duellist").textContent()), "tavla viser duellen som ikke er spilt");
  await put("games/dvar/players/p1/scores", { 0: 3 }); await wait(1200);
  check(/Pågår/.test(await p.locator(".duellist").textContent()) && /3/.test(await p.locator(".dlteam").first().textContent()), "tavla viser at duellen pågår, med snittet");
  await put("games/dvar/players/p3/scores", { 0: 2 }); await wait(1200);
  check(/Gløgg vant/.test(await p.locator(".duellist").textContent()) && await p.locator(".dlteam.r.w").count() === 1, "tavla viser vinneren");
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(ow <= 0, "ingenting stikker ut: " + ow);
  if (SHOT) { await p.locator(".duellist").scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + "/dueltavle.png" }); }
  await b.close(); process.exit(fails ? 1 : 0);
})();
