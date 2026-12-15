// v606: the lobby tells a team what the night is played for: challenges, the duel and each award with its bonus.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const SITE = "http://localhost:8080/", DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 760 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.team.lobbyx", '"t2"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-lobbyx"); await wait(1800);
  check(await p.locator(".stakes").count() === 1, "lobbyen viser hva kvelden spilles om");
  const t = await p.locator(".stakes").textContent();
  check(/Én duell per lag/.test(t) && /−1/.test(t), "duellen er forklart med bonusen");
  const aw = await p.evaluate(() => data.G.meta.awards.map(a => a.title));
  check(aw.every(a => t.includes(a)), "alle kåringene er med: " + aw.join(", "));
  check(t.indexOf("Beste lagbilde") < 0 || t.indexOf("Beste lagbilde") < Math.max(...aw.filter(a => !/bilde/i.test(a)).map(a => t.indexOf(a)), 0) || aw.length === 1, "lagbildet står først av kåringene");
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
