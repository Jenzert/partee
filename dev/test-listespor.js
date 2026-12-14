// v565: a live round in the home list says which hole you are on and shows a hole track; a lobby round says it waits.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const mine = [
    { id: "lsaa", name: "Julebordgolf", n: 4, mode: "teams", createdAt: Date.now() - 3600e3, st: "live", hole: 3 },
    { id: "lsbb", name: "Lobbyrunde", n: 3, mode: "teams", createdAt: Date.now() - 1800e3, st: "lobby" },
    { id: "lscc", name: "Fredagsgolf", n: 3, mode: "teams", createdAt: Date.now() - 86400e3 * 3, st: "done", win: "Skumtoppene" }];
  for (const rm of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, reducedMotion: rm ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(m => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.mine", JSON.stringify(m)); }, mine);
    const p = await ctx.newPage(); p.on("pageerror", e => ok(false, "Error " + e.message));
    await p.goto("http://localhost:8080/"); await wait(1500);
    const r = await p.evaluate(() => [...document.querySelectorAll(".gamerow .list-btn")].map(b => ({ id: b.dataset.open, meta: b.querySelector(".muted.small")?.textContent || "", track: b.querySelectorAll(".gtrack i").length, on: b.querySelectorAll(".gtrack i.on").length, now: b.querySelectorAll(".gtrack i.now").length, anim: b.querySelector(".gtrack i.now") ? getComputedStyle(b.querySelector(".gtrack i.now")).animationName : "" })));
    const live = r.find(x => x.id === "lsaa"), lob = r.find(x => x.id === "lsbb"), done = r.find(x => x.id === "lscc");
    ok(live && /^Hull\s3\sav\s4/.test(live.meta), `live row meta «${live?.meta}»`);
    ok(live && live.track === 4 && live.on === 2 && live.now === 1, `live row track 4 bars, 2 done, 1 now (${live?.track}/${live?.on}/${live?.now})`);
    ok(lob && /^Venter i lobbyen/.test(lob.meta) && lob.track === 0, `lobby row «${lob?.meta}», no track`);
    ok(done && /3\shull/.test(done.meta) && done.track === 0, `done row keeps «${done?.meta}»`);
    ok(rm ? live.anim === "none" : /rsnow/.test(live.anim), `reduced motion ${rm}: animation «${live?.anim}»`);
    const ov = await p.evaluate(() => { const b = document.querySelector('[data-open="lsaa"].list-btn'), t = b.querySelector(".gtrack").getBoundingClientRect(), r = b.getBoundingClientRect(); return t.right <= r.right && t.bottom <= r.bottom; });
    ok(ov, "track stays inside the row");
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
