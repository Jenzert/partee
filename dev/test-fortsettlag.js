// v591: the «Fortsett» bar on the home screen shows your team's mascot (with the red live dot in its corner), and a screen reader hears the team name. Stays on one row at 320–375 px; reduced motion keeps it still.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara", "Tilt"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/fslag", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", scores: { 0: 2, 1: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 4 }, joinedAt: 2 } } });
  const b = await chromium.launch();
  for (const [vw, rm] of [[375, "no-preference"], [320, "reduce"]]) {
    const t = `${vw} px${rm === "reduce" ? ", rolig" : ""}`;
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.team.fslag", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-fslag"); await wait(1600); await p.goto(SITE); await wait(1500);
    if (SHOT) await p.screenshot({ path: `${SHOT}/fortsettlag-${vw}.png` });
    const r = await p.evaluate(() => { const bt = document.querySelector(".resume"); if (!bt) return null; const e = bt.querySelector(".rsemo"), d = e?.querySelector(".rsdot"), go = bt.querySelector(".rsgo"), tx = bt.querySelector(".rstxt");
      const er = e?.getBoundingClientRect(), dr = d?.getBoundingClientRect(), gr = go.getBoundingClientRect(), xr = tx.getBoundingClientRect();
      return { emo: e?.firstChild?.textContent, dotCorner: dr && er && dr.right > er.right - 10 && dr.top < er.top + 10, oneRow: Math.abs((gr.top + gr.bottom) / 2 - (xr.top + xr.bottom) / 2) < 8, sr: bt.querySelector(".sr-only")?.textContent || "", anim: getComputedStyle(e).animationName, sw: document.documentElement.scrollWidth }; });
    check(r && r.emo === "🦊", `${t}: «Fortsett» viser maskoten til laget ditt`);
    check(r && r.dotCorner, `${t}: den røde live-prikken sitter i hjørnet av maskoten`);
    check(r && /Skumtoppene/.test(r.sr), `${t}: skjermlesere hører lagnavnet`);
    check(r && (vw < 360 || r.oneRow) && r.sw <= vw, `${t}: ${vw < 360 ? "" : "«Fortsett» står på samme rad, og "}ingenting går ut av skjermen`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.anim === "rsemoin"), `${t}: maskoten ${rm === "reduce" ? "står stille" : "spretter inn"}`);
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
