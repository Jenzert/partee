// «Lagene» during the round (v544): each team card has hole ticks; the hole a team just finished pops. Not in the lobby; calm with reduced motion.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry", "Schouskjelleren"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const game = status => ({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status, current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 2 }, t3: { name: "Par-tyene", emoji: "🐙", joinedAt: 3, hole: 6, done: true } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4, 1: 3 }, joinedAt: 3 }, d: { name: "Kari", tid: "t3", team: "Par-tyene", scores: { 0: 3, 1: 3, 2: 2, 3: 3, 4: 3, 5: 3 }, joinedAt: 4 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, status, reduce) => {
    await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify(game(status)) });
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify("t1")); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1200);
    if (status === "live") { await p.evaluate(() => { view.tab = "teams"; rerender(); }); await p.waitForTimeout(700); }
    return { p, ctx };
  };
  const cards = p => p.$$eval(".lteams .lteam", ls => ls.map(l => { const t = l.querySelector(".clmtrack"); return { name: l.querySelector(".tnm")?.textContent, n: t ? t.children.length : 0, on: t ? t.querySelectorAll(".on").length : 0, now: t ? t.querySelectorAll(".now").length : 0, pop: t ? t.querySelectorAll(".pop").length : 0, hid: t?.getAttribute("aria-hidden"), popAnim: t?.querySelector(".pop") ? getComputedStyle(t.querySelector(".pop")).animationName : "", nowAnim: t?.querySelector(".now") ? getComputedStyle(t.querySelector(".now")).animationName : "", over: t ? t.getBoundingClientRect().right > l.querySelector(".tstat").getBoundingClientRect().left + 1 : false }; }));
  const by = (cs, n) => cs.find(c => c.name === n) || {};
  let { p, ctx } = await open("lstrx", "live");
  let cs = await cards(p);
  check(cs.length === 3 && cs.every(c => c.n === 6 && c.hid === "true"), "hvert lagkort har seks skjulte hullstreker");
  check(by(cs, "Bogeybanden").on === 3 && by(cs, "Slurkene").on === 2 && by(cs, "Par-tyene").on === 6, "strekene følger hullet hvert lag er på");
  check(cs.every(c => !c.pop), "ingen sprett før noen flytter seg");
  check(cs.every(c => !c.over), "strekene går ikke inn i hull- og poengmerket");
  check(by(cs, "Slurkene").nowAnim === "none", "nå-streken blinker ikke på Lagene (rolig liste)");
  await fetch(`${DB}/games/lstrx/teams/t2/hole.json`, { method: "PUT", body: "3" });
  await p.waitForFunction(() => [...document.querySelectorAll(".lteams .lteam")].some(l => /Slurkene/.test(l.textContent) && l.querySelector(".clmtrack .pop")), null, { timeout: 6000 }).catch(() => {});
  cs = await cards(p);
  const s = by(cs, "Slurkene");
  check(s.on === 3 && s.pop === 1 && s.popAnim === "clmpop", "Slurkene går videre: hullet de fullførte spretter");
  check(by(cs, "Bogeybanden").pop === 0, "de andre lagene spretter ikke");
  await ctx.close();
  ({ p, ctx } = await open("lstrz", "live", true));
  await fetch(`${DB}/games/lstrz/teams/t2/hole.json`, { method: "PUT", body: "3" });
  await p.waitForTimeout(2000);
  cs = await cards(p);
  check(by(cs, "Slurkene").on === 3 && ["none", ""].includes(by(cs, "Slurkene").popAnim), "redusert bevegelse: streken fylles uten sprett");
  await ctx.close();
  ({ p, ctx } = await open("lstry", "lobby"));
  check(!(await p.$(".lteams .clmtrack")), "i lobbyen er det ingen hullstreker");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
