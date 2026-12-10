// The «X mangler» warning goes away once the missing sips are in (v443), for a team and for the referee.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const toastOn = p => p.evaluate(() => { const t = document.getElementById("toast"); return !!t && !t.hidden && /mangler/.test(t.textContent); });
(async () => {
  const b = await chromium.launch();
  const page = async (gid, team) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400); return p;
  };
  // Team: hole 3 of livexx, nobody has sips yet.
  let p = await page("livexx", "t1");
  await p.click("#arrived"); await p.waitForTimeout(500);
  await p.click("#finish"); await p.waitForTimeout(400);
  check(await toastOn(p), "lag: «Jens, Ola mangler» vises på første trykk");
  await p.click('[data-rpar="t1"]'); await p.waitForTimeout(600);
  check(!(await toastOn(p)), "lag: varselet forsvinner når alle har slurker");
  check(/Ferdig, videre/.test(await p.textContent("#finish")), "lag: knappen sier «Ferdig, videre» igjen");
  // Finish the night as a team; «Stem på beste lagbilde» lands on the vote (v444).
  for (let h = 3; h <= 5; h++) {
    if (await p.$("#arrived")) { await p.click("#arrived"); await p.waitForTimeout(400); }
    await p.click('[data-rpar="t1"]'); await p.waitForTimeout(300); await p.click("#finish");
    for (let k = 0; k < 12 && h < 5 && !(await p.$("#teego")); k++) await p.waitForTimeout(250);
    if (h < 5) { await p.click("#teego"); await p.waitForTimeout(700); }
  }
  await p.waitForTimeout(900);
  check(!/akkurat nå, akkurat/.test(await p.textContent("#app")), "i mål: ingen dobbel «akkurat»");
  await p.click("text=Stem på beste lagbilde"); await p.waitForTimeout(900);
  const top = await p.evaluate(() => document.getElementById("awardsec")?.getBoundingClientRect().top ?? -999);
  check(top > 0 && top < 200, `«Stem på beste lagbilde» viser kåringene øverst (top ${Math.round(top)})`);
  // Referee: two players, hole 1 has no sips.
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/flowx", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), current: 0, host: "hostdev1", awards: [] }, players: { p0: { name: "Jens", tid: "", team: "", scores: {}, joinedAt: 0 }, p1: { name: "Ola", tid: "", team: "", scores: {}, joinedAt: 1 } } });
  p = await page("flowx");
  await p.click("#refnext"); await p.waitForTimeout(400);
  check(await toastOn(p), "dommer: «Jens, Ola mangler» vises på første trykk");
  for (const id of ["p0", "p1"]) { await p.click(`[data-rs="${id}"][data-d="1"]`); await p.waitForTimeout(400); }
  check(!(await toastOn(p)), "dommer: varselet forsvinner når alle er ført");
  await b.close();
})();
