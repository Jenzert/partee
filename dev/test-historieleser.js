// v608: the story with a keyboard and a screen reader: each card is announced, arrows move, nothing moves by itself, Tab stays inside.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 3 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/hles", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 3 * 3600e3, endedAt: Date.now() - 30e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 2, done: true, joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([3, 2, 3]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3, 3, 4]), joinedAt: 2 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 740 } });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hles", '"t1"'); localStorage.setItem("pubgolf.cer.hles", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-hles"); await wait(1800);
  await p.focus("#storyopen"); await p.keyboard.press("Enter"); await wait(600);
  const live = () => p.locator("#stlive").textContent();
  check(/^Kort 1 av \d+\. .*Fredagsgolf/.test(await live()), "første kort leses opp: " + (await live()).slice(0, 60));
  await p.keyboard.press("ArrowRight"); await wait(400);
  check(/^Kort 2 av \d+\. .*3 barer/.test(await live()), "piltast går videre, og kortet leses opp: " + (await live()).slice(0, 60));
  await wait(6000);
  check(/^Kort 2 av/.test(await live()), "med tastatur går kortene ikke videre av seg selv");
  for (let k = 0; k < 4; k++) await p.keyboard.press("Tab");
  check(await p.evaluate(() => !!document.activeElement.closest(".story")), "Tab blir inne i historien");
  check(/piltastene/.test(await p.getAttribute(".story", "aria-label")), "dialogen sier at man blar med piltastene");
  await p.keyboard.press("Escape"); await wait(400);
  check(await p.evaluate(() => document.activeElement?.id) === "storyopen", "Esc lukker, og fokus går tilbake til knappen");
  await b.close(); process.exit(fails ? 1 : 0);
})();
