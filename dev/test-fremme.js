// «Vi er fremme» lander med liv: hullflisen stemples ned og gårkortet får et glimt, én gang. Med redusert bevegelse står alt stille.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const gid = rm === "reduce" ? "fremrm" : "fremme";
    await put("games/" + gid, { meta: { name: "Fremme", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, holeAt: Date.now() - 300e3 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
      players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    check(await p.locator("#arrived").count() === 1, `${rm}: «Vi er fremme» vises på vei til hull 2`);
    await p.locator("#arrived").click(); await wait(120);
    const r = await p.evaluate(() => { const h = document.querySelector(".refhead .holeno"), w = document.querySelector(".walkcard.here");
      return { h: h?.classList.contains("arrive") ? getComputedStyle(h).animationName : "", w: w?.classList.contains("arrive") ? getComputedStyle(w).animationName : "", here: !!w, wc: w?.className, wa: w ? getComputedStyle(w).animationName : "" }; });
    check(r.here, `${rm}: gårkortet sier «Fremme på»`);
    if (rm === "reduce") check(!r.h && !r.w, "redusert bevegelse: ingen sprett eller glimt");
    else { check(r.h === "holeland", "hullflisen stemples ned (" + r.h + ")"); check(r.w === "wkhere", "gårkortet får et glimt (" + r.w + ")" + JSON.stringify(r));
      await wait(1200); await p.evaluate(() => rerender()); await wait(100);
      check(await p.evaluate(() => !document.querySelector(".refhead .holeno.arrive")), "en senere omtegning spiller den ikke av igjen"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
