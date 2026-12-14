// v570: når lagene som deler plass er i mål, sier Lagtavla ikke lenger «Neste bar avgjør». Står en kåring med bonus åpen: «Kåringene kan fortsatt skille dere/lagene.» Ellers: «endte likt på 2. plass på E.»
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, awards, doneT2 = true) => { const teams = {}, players = {};
    [["t1", "Bogeybanden", "🐸", 3], ["t2", "Skumtoppene", "🦊", 3], ["t3", "Humlene", "🐝", 4], ["t4", "Ølkameratene", "🍺", 2]].forEach(([id, name, emoji, sc], k) => {
      const done = id !== "t2" || doneT2; teams[id] = { name, emoji, joinedAt: k, ready: true, hole: done ? 2 : 1, ...(done ? { done: true } : {}) };
      players[id + "p"] = { name: id + "p", tid: id, team: name, scores: done ? { 0: sc, 1: 3 } : { 0: sc }, joinedAt: 0 }; });
    if (!doneT2) players.t2p.scores = { 0: 3 };
    return put("games/" + gid, { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: doneT2 ? "done" : "live", startedAt: Date.now() - 3600e3, host: "x", awards }, teams, players }); };
  const b = await chromium.launch(), errs = [];
  const cap = async (gid, team) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(900);
    const r = await p.evaluate(() => [...document.querySelectorAll(".tiecap")].map(c => c.textContent.replace(/\s+/g, " ").replace(/^🤝 ?/, "").trim()));
    await ctx.close(); return r; };
  const open = [{ title: "Beste lagbilde", bonus: 2, winner: "" }];
  await seed("slaa", open);
  let r = await cap("slaa", "t1");
  check(r[0] === "Dere og Skumtoppene står likt på 2. plass på E. Kåringene kan fortsatt skille dere.", `ferdig, kåring åpen: «${r[0]}»`);
  r = await cap("slaa", "t3");
  check(r[0] === "Bogeybanden og Skumtoppene står likt på 2. plass på E. Kåringene kan fortsatt skille lagene.", `annet lag ser: «${r[0]}»`);
  await seed("slbb", [{ title: "Beste lagbilde", bonus: 2, winner: "t4" }]);
  r = await cap("slbb", "t1");
  check(r[0] === "Dere og Skumtoppene endte likt på 2. plass på E.", `alt avgjort: «${r[0]}»`);
  await seed("slcc", []);
  r = await cap("slcc", "t1");
  check(r[0] === "Dere og Skumtoppene endte likt på 2. plass på E.", `uten kåringer: «${r[0]}»`);
  await seed("sldd", open, false);
  r = await cap("sldd", "t1");
  check(!r.length || /Neste bar avgjør\.$/.test(r[0]), `et lag har bar igjen: «${r[0] || "ingen likhet ennå"}»`);
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
