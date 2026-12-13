// The hole recap on «Neste tee» (v545): the number says what it is («Lagets snitt» / «Mot par» alone), reads well to a screen reader, and stamps in only with motion on.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = [["Tilt", 59.9139, 10.7522], ["Kulturhuset", 59.9145, 10.7490], ["Bar Boca", 59.9230, 10.7580], ["Himkok", 59.9170, 10.7560]].map(([n, lat, lon]) => ({ name: n, drink: "Pils", par: 3, lat, lon }));
  const b = await chromium.launch(), errs = [];
  const run = async (gid, solo, reduce, vw = 375) => {
    const players = solo ? { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4 }, joinedAt: 1 } } : { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, joinedAt: 1 }, b: { name: "Ida", tid: "t1", team: "Bogeybanden", scores: { 0: 2, 1: 4 }, joinedAt: 2 } };
    players.c = { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4 }, joinedAt: 3 };
    await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 1, holeAt: now - 900e3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 1 } }, players }) });
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify("t1")); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400);
    await p.click("#finish");
    await p.waitForSelector(".recap .ravg", { timeout: 6000 }).catch(() => {});
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const a = document.querySelector(".recap .ravg"); if (!a) return null; const vis = a.querySelector("[aria-hidden]"), sr = a.querySelector(".sr-only"), b = a.querySelector("b"), head = a.closest(".rchead"), lab = head.querySelector(".label");
      return { vis: vis?.textContent.replace(/\s+/g, " ").trim(), sr: sr?.textContent, anim: b ? getComputedStyle(b).animationName : "", over: lab.getBoundingClientRect().right > a.getBoundingClientRect().left + 1 || a.getBoundingClientRect().right > head.getBoundingClientRect().right + 1 }; });
    await ctx.close(); return r;
  };
  let r = await run("snitx", false);
  check(r && r.vis === "Lagets snitt +0,5", "to spillere: «Lagets snitt +0,5» står ved tallet (" + r?.vis + ")");
  check(r && r.sr === "Lagets snitt: +0,5 mot par", "skjermleser hører «Lagets snitt: +0,5 mot par»");
  check(r && r.anim === "ravgstamp", "tallet stemples inn etter kortene");
  check(r && !r.over, "merket kolliderer ikke med «Hull 2 ferdig»");
  r = await run("snity", true);
  check(r && r.vis === "Mot par +1" && r.sr === "+1 mot par", "alene på laget: «Mot par +1»");
  r = await run("snitz", false, true, 320);
  check(r && r.anim === "none", "redusert bevegelse: ingen stempling");
  check(r && !r.over, "320 px: merket får plass");
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
