// «Vi er fremme»: det ferdige hullets prikk fylles med et sprett og den neste får én gullring, uten å starte på nytt
// når siden tegnes om, uten å stjele prikkens vanlige skygge etterpå, og uten bevegelse når mobilen ber om redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
(async () => {
  const b = await chromium.launch(), W = +(process.env.VW || 360);
  for (const rm of ["no-preference", "reduce"]) {
    await put("games/prikx", { meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 0 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: 0 } }, players: { p1: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skumtoppene", scores: {}, joinedAt: 1 } } });
    const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.prikx", '"t1"'); });
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-prikx"); await wait(1800);
    const before = await p.evaluate(() => getComputedStyle(document.querySelectorAll("#rdots .dot")[1]).boxShadow);
    await p.click("#finish"); await wait(150);
    const a = await p.evaluate(() => { const d = [...document.querySelectorAll("#rdots .dot")]; const an = el => el.getAnimations().map(x => x.animationName); return { d0: d[0].className, d1: d[1].className, a0: an(d[0]), a1: an(d[1]), t0: d[0].getAnimations()[0]?.effect.getComputedTiming().progress ?? 0 }; });
    if (rm === "reduce") ok(!a.a0.length && !a.a1.length, "redusert bevegelse: prikkene bytter uten animasjon");
    else {
      ok(/justdone/.test(a.d0) && a.a0.includes("dotfill"), "hull 1 sin prikk fylles med et sprett");
      ok(/arrive/.test(a.d1) && /now/.test(a.d1) && a.a1.includes("dotarrive"), "hull 2 sin prikk får én gullring");
      // A re-render in the middle keeps going from where it was instead of starting over.
      await p.evaluate(() => refresh()); await wait(60);
      const t1 = await p.evaluate(() => document.querySelectorAll("#rdots .dot")[0].getAnimations()[0]?.effect.getComputedTiming().progress ?? 1);
      ok(t1 >= a.t0, `omtegning midt i starter ikke sprettet på nytt (${(+a.t0).toFixed(2)} → ${(+t1).toFixed(2)})`);
    }
    await wait(1500);
    await p.evaluate(() => document.querySelector(".bsheet .ghost, #sheetclose, .sheetbg")?.click()); await wait(400);
    const after = await p.evaluate(() => { const d = document.querySelectorAll("#rdots .dot")[1]; return { cls: d.className, anims: d.getAnimations().filter(x => /dot(fill|arrive)/.test(x.animationName)).length, sh: getComputedStyle(d).boxShadow }; });
    ok(after.anims === 0 && after.sh !== "none" || after.sh === before, `etterpå: ingen animasjon igjen, prikken har vanlig skygge (${rm})`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ingenting renner over (${rm})`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
