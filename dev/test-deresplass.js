// The ceremony for a team on the podium (v553): its own medal step says «Det er dere!», the photo gets a gold ring, and its chip on the winner screen is lit «dere». Other teams' steps don't.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const J = ["team1.jpg", "team2.jpg", "team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = async gid => { const teams = {}, players = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Par-tyene", "🐙"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 2, done: true, photo: J[k] }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3, 1: 3 + [0, 3, 1, 2][k], 2: 3 }, joinedAt: 1 }; });
    await put("games/" + gid, null);
    await put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "done", endedAt: Date.now(), startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, votes: { t1: { 0: "t3" }, t2: { 0: "t3" }, t3: { 0: "t1" }, t4: { 0: "t3" } } }); };
  const b = await chromium.launch(), errs = [];
  const run = async (gid, team, reduce) => {
    await seed(gid);
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid);
    const steps = {};
    for (let k = 0; k < 120 && !(await p.$("#cerclose")); k++) {
      const s = await p.evaluate(() => { const r = document.querySelector(".ceremony .reveal.place[data-rank]"); return r ? { rank: r.dataset.rank, mine: r.classList.contains("mine"), dere: r.querySelector(".cerdere")?.textContent || "", anim: r.querySelector(".cerdere") ? getComputedStyle(r.querySelector(".cerdere")).animationName : "" } : null; });
      if (s && !steps[s.rank]) steps[s.rank] = s;
      await p.waitForTimeout(150);
    }
    const fin = await p.evaluate(() => [...document.querySelectorAll(".cerpod span")].map(s => ({ t: s.textContent, me: s.classList.contains("me") })));
    await ctx.close(); return { steps, fin };
  };
  let r = await run("dplx", "t4");
  check(r.steps["3"]?.mine && /Det er dere!/.test(r.steps["3"].dere), "3. plass for eget lag: «Det er dere!»");
  check(r.steps["3"]?.anim === "cerdere", "merket spretter inn");
  check(r.steps["2"] && !r.steps["2"].mine && !r.steps["2"].dere, "2. plass (et annet lag): ingen «Det er dere!»");
  const me = r.fin.find(s => s.me);
  check(me && /Par-tyene/.test(me.t) && /dere/.test(me.t) && r.fin.filter(s => s.me).length === 1, "vinnerskjermen: Par-tyene-merket lyser med «dere»");
  r = await run("dply", "t2");
  check(Object.values(r.steps).every(s => !s.mine) && !r.fin.some(s => s.me), "lag utenfor pallen: ingen «dere»-markering på pallen");
  r = await run("dplz", "t4", true);
  const s3 = r.steps["3"];
  check(!s3 || (s3.mine && s3.anim === "none"), "redusert bevegelse: «Det er dere!» uten sprett");
  check(r.fin.some(s => s.me), "redusert bevegelse: merket lyser på vinnerskjermen");
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
