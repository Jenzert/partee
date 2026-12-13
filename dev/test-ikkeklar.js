// Host taps «Start runden» with a team not ready (v552): the button names that team, its card waves with a gold edge and red «ikke klare», a screen reader hears who; second tap starts.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const seed = (gid, notReady) => fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Lørdagsgolf", createdAt: now - 600e3, holes, mode: "teams", status: "lobby", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: now - 500e3, hole: 0, ready: true }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: now - 400e3, hole: 0, ready: !notReady.includes("t2") }, t3: { name: "Par-tyene", emoji: "🐙", joinedAt: now - 300e3, hole: 0, ready: !notReady.includes("t3") } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: {}, joinedAt: 3 }, d: { name: "Kari", tid: "t3", team: "Par-tyene", scores: {}, joinedAt: 4 } } }) });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, reduce) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("hostdev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify("t1")); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400);
    return { p, ctx };
  };
  const cards = p => p.$$eval(".lteam[data-lt]", cs => cs.map(c => ({ id: c.dataset.lt, nr: c.classList.contains("notready"), anim: getComputedStyle(c).animationName })));
  await seed("ikkx", ["t3"]);
  let { p, ctx } = await open("ikkx");
  await p.click("#startgame"); await p.waitForTimeout(150);
  check((await p.textContent("#startgame")) === "Par-tyene er ikke klare. Trykk igjen for å starte", "knappen sier hvilket lag som ikke er klart");
  let cs = await cards(p);
  check(cs.find(c => c.id === "t3")?.nr && !cs.find(c => c.id === "t2")?.nr, "kortet til Par-tyene markeres, de klare lagene ikke");
  check(cs.find(c => c.id === "t3")?.anim === "ltwave", "kortet vinker");
  check(/Par-tyene er ikke klare/.test(await p.evaluate(() => document.getElementById("srlive")?.textContent || "")), "skjermleser hører hvem som ikke er klare");
  check((await (await fetch(`${DB}/games/ikkx/meta/status.json`)).json()) === "lobby", "første trykk starter ikke runden");
  await p.waitForTimeout(5300);
  cs = await cards(p);
  check(!cs.some(c => c.nr), "markeringen går over etter noen sekunder");
  check(/Start runden/.test(await p.textContent("#startgame")), "knappen er tilbake til «Start runden»");
  await p.click("#startgame"); await p.waitForTimeout(100); await p.click("#startgame"); await p.waitForTimeout(900);
  check((await (await fetch(`${DB}/games/ikkx/meta/status.json`)).json()) === "live", "andre trykk starter runden");
  await ctx.close();
  await seed("ikky", ["t2", "t3"]);
  ({ p, ctx } = await open("ikky", true));
  await p.click("#startgame"); await p.waitForTimeout(150);
  check((await p.textContent("#startgame")) === "2 lag er ikke klare. Trykk igjen for å starte", "to lag: «2 lag er ikke klare»");
  cs = await cards(p);
  check(cs.filter(c => c.nr).length === 2 && cs.every(c => c.anim === "none"), "redusert bevegelse: begge kortene markeres uten å vinke");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
