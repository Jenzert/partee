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
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  // Team: hole 3 of livexx, nobody has sips yet.
  let p = await page("livexx", "t1");
  await p.click('[data-tab="route"]'); await p.waitForTimeout(700);
  check(/På vei til Bar Boca/.test(await p.evaluate(() => document.querySelector(".wrow.me, .wrow:has(em)")?.innerText.replace(/\s+/g, " ") || document.querySelector("#app").innerText.replace(/\s+/g, " "))), "ruta: eget lag står «På vei til» før «Vi er fremme» (v448)");
  await p.click('[data-tab="team"]'); await p.waitForTimeout(700);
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
  // v594: a team home without its photo is offered «Ta lagbildet nå» instead; give both teams a photo so there is something to vote on
  { const px = "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="15"><rect width="20" height="15" fill="#c33"/></svg>`).toString("base64");
    for (const t of ["t1", "t2"]) await fetch(`${DB}/games/livexx/teams/${t}.json`, { method: "PATCH", body: JSON.stringify({ photo: px }) }); await p.waitForTimeout(1200); }
  await p.click("text=Stem på beste lagbilde"); await p.waitForTimeout(900);
  const top = await p.evaluate(() => document.getElementById("awardsec")?.getBoundingClientRect().top ?? -999);
  check(top > 0 && top < 200, `«Stem på beste lagbilde» viser kåringene øverst (top ${Math.round(top)})`);
  // Done night, three team photos (v445): the sheet counts like the row, the ribbon leaves the name readable, one vote of three «leder».
  {
    const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="${c}"/></svg>`).toString("base64");
    const T = { t1: ["Bogeybanden", "🐸", [2, 2], "#c84"], t2: ["Skumtoppene", "🦊", [3, 2], "#48c"], t3: ["Hole in Wine", "🐝", [3, 3], "#8c4"] }, teams = {}, players = {};
    for (const [tid, [name, emoji, sc, c]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 2, done: true, photo: ph(c) }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { ...sc }, joinedAt: 1 }; }
    await put("games/votex", { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, current: 1, host: "hostdev1", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players });
    p = await page("votex", "t1"); await p.evaluate(() => localStorage.setItem("pubgolf.cer.votex", "true")); await p.reload(); await p.waitForTimeout(1400);
    await p.click('figure[data-picview="0"][data-t="t2"]'); await p.waitForTimeout(700);
    check(/^(, bilde )?1 av 3/.test(await p.textContent(".pbpos")), "bildearket teller som rekka (første stembare bilde er 1 av 3)");
    await p.click("#picvote"); await p.waitForTimeout(1100);
    const ov = await p.evaluate(() => { const f = document.querySelector('figure[data-t="t2"]'), r = f.querySelector(".myribbon").getBoundingClientRect(), c = f.querySelector("figcaption").getBoundingClientRect(); return r.bottom > c.top + 1; });
    check(!ov, "«Deres stemme» dekker ikke lagnavnet");
    check(/leder med 1 stemme/.test(await p.textContent(".awin")), "én av tre stemmer: «leder», ikke «vant»");
  }
  // Host after the night (v446): a tied photo vote can be decided and undone, and the prize-giving can be replayed.
  {
    await put("games/votex/votes", { t2: { 0: "t3" }, t3: { 0: "t2" } });
    p = await page("votex"); await p.evaluate(() => localStorage.setItem("pubgolf.cer.votex", "true")); await p.reload(); await p.waitForTimeout(1400);
    check((await p.$$(".hostpick [data-award]")).length === 2, "vert: uavgjort gir to valgknapper");
    await p.click('.hostpick [data-t="t3"]'); await p.waitForTimeout(800);
    check(/Hole in Wine vant/.test(await p.textContent(".awin")) && !!(await p.$(".hostundo")), "vert: valget gir vinner og en angreknapp");
    await p.click(".hostundo"); await p.waitForTimeout(800);
    check(!(await p.$(".awin")) && (await p.$$(".hostpick [data-award]")).length === 2, "vert: angre gir uavgjort igjen");
    await p.evaluate(() => scrollTo(0, 0)); await p.click("#replaycer"); await p.waitForTimeout(800);
    check(!!(await p.$(".ceremony")), "vert: premieutdelingen kan ses igjen");
  }
  // Host whose own team is done (v447): the waiting card points to «Avslutt runden» on the board.
  {
    await fetch(`${DB}/games/livexx/teams/t1.json`, { method: "PATCH", body: JSON.stringify({ done: true, hole: 5 }) });
    p = await page("livexx", "t1");
    check(!!(await p.$(".endlink")), "vert i mål: ser lenken til «Avslutt runden»");
    await p.click(".endlink"); await p.waitForTimeout(900);
    const y = await p.evaluate(() => document.getElementById("endgame")?.getBoundingClientRect().top ?? -1);
    check(y > 60 && y < 600, `lenken lander på avslutt-knappen (y ${Math.round(y)})`);
    await p.click("#endgame"); await p.waitForTimeout(300);
    check(/Trykk igjen/.test(await p.textContent("#endgame")), "første trykk på «Avslutt» ber om bekreftelse");
  }
  // Referee: two players, hole 1 has no sips.
  await put("games/flowx", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), current: 0, host: "hostdev1", awards: [] }, players: { p0: { name: "Jens", tid: "", team: "", scores: {}, joinedAt: 0 }, p1: { name: "Ola", tid: "", team: "", scores: {}, joinedAt: 1 } } });
  p = await page("flowx");
  await p.click("#refnext"); await p.waitForTimeout(400);
  check(await toastOn(p), "dommer: «Jens, Ola mangler» vises på første trykk");
  for (const id of ["p0", "p1"]) { await p.click(`[data-rs="${id}"][data-d="1"]`); await p.waitForTimeout(400); }
  check(!(await toastOn(p)), "dommer: varselet forsvinner når alle er ført");
  await b.close();
})();
