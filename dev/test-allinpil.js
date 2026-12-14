// v579: when the whole team is in, «Ferdig, videre til hull N» keeps its arrow; the shine runs on its own layer and the arrow nudges forward.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const seed = gid => fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Pilkveld", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 1, host: "x", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 1, holeAt: now - 600e3, ready: true, arrived: 1 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 1, ready: true } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, joinedAt: 1 }, b: { name: "Ida", tid: "t1", team: "Bogeybanden", scores: { 0: 2 }, joinedAt: 2 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4 }, joinedAt: 3 } } }) });
  const b = await chromium.launch(), errs = [];
  const arrow = p => p.evaluate(() => { const f = document.getElementById("finish"), a = getComputedStyle(f, "::after"), s = getComputedStyle(f, "::before"), r = f.getBoundingClientRect();
    return { text: f.textContent.trim(), allin: f.classList.contains("allin"), pop: f.classList.contains("pop"), img: a.backgroundImage, w: a.width, pos: a.position, anim: a.animationName, shine: s.content !== "none" && s.display !== "none" ? s.backgroundImage : "", shineAnim: s.animationName, right: r.right }; });
  for (const reduce of [false, true]) {
    const gid = reduce ? "allpr" : "allp";
    await seed(gid);
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"p1dev"'); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1500);
    if (await p.locator("#finish").count() === 0) { await p.click("#ctabar button"); await p.waitForTimeout(900); }
    const before = await arrow(p);
    check(/Ferdig med hull 2/.test(before.text) && /svg/.test(before.img), (reduce ? "[redusert] " : "") + "før alle er ført har knappen pila");
    await p.locator(".refrow", { hasText: "Ida" }).locator("button:has-text('+')").click(); await p.waitForTimeout(250);
    const mid = await arrow(p);
    await p.waitForTimeout(1500);
    const after = await arrow(p);
    check(/videre til hull 3/.test(after.text) && after.allin, (reduce ? "[redusert] " : "") + "alle ført: «Ferdig, videre til hull 3»" + ` (${after.text})`);
    check(/svg/.test(mid.img) && mid.w === "26px" && mid.pos === "static", (reduce ? "[redusert] " : "") + "pila står der mens knappen spretter" + ` (${mid.img.slice(0, 30)} ${mid.w} ${mid.pos})`);
    check(/svg/.test(after.img) && after.w === "26px", (reduce ? "[redusert] " : "") + "pila står der etterpå også");
    if (!reduce) {
      check(mid.pop && /gradient/.test(mid.shine) && mid.shineAnim === "allinshine", "glansen går over knappen på et eget lag");
      check(mid.anim === "allinarrow", "pila dytter seg fremover");
    } else {
      check(!mid.shine && mid.anim === "none", "[redusert] ingen glans og ingen dytt");
    }
    await ctx.close();
  }
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
