// Penalties say what they were for (v549): «5 · Dobbel bogey 💦», kept in the round for every phone, undone one at a time, read out in words.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const seed = gid => fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 1, holeAt: now - 900e3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 1 } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, pen: { 1: 1 }, joinedAt: 1 }, b: { name: "Ida", tid: "t1", team: "Bogeybanden", scores: { 0: 2, 1: 4 }, joinedAt: 2 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4 }, joinedAt: 3 } } }) });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, reduce) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify("t1")); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400);
    return { p, ctx };
  };
  const row = (p, name) => p.evaluate(n => { const r = [...document.querySelectorAll(".refrow")].find(x => x.querySelector(".rname strong").textContent.startsWith(n)); const w = r.querySelector(".penwhy"); return { line: r.querySelector(".rname .small").textContent, icons: w ? w.querySelector("[aria-hidden]").textContent : "", sr: w ? w.querySelector(".sr-only").textContent : "", anim: w?.querySelector(".pnew") ? getComputedStyle(w.querySelector(".pnew")).animationName : "none", fits: r.querySelector(".rname").getBoundingClientRect().right <= r.querySelector(".rbtns").getBoundingClientRect().left + 1 }; }, name);
  const give = async (p, name, k) => { await p.locator(".refrow", { hasText: name }).locator(`button[data-rpen], button.rt[aria-label*="traff"]`).first().click(); await p.waitForTimeout(400); await p.click(`[data-pk="${k}"]`); await p.waitForTimeout(450); };
  await seed("strfx");
  let { p, ctx } = await open("strfx");
  let r = await row(p, "Jens");
  check(r.icons === "⚑" && r.sr === ", straff for noe", "gammel straff uten grunn vises som ⚑");
  r = await row(p, "Ida");
  check(r.icons === "" && !/straff/.test(r.sr), "ingen straff: ingen ikoner");
  await give(p, "Ida", 0);
  r = await row(p, "Ida");
  check(/^5 · Dobbel bogey/.test(r.line) && r.icons === "💦", "søl: «5 · Dobbel bogey 💦»");
  check(r.sr === ", straff for søl", "skjermleser: «straff for søl»");
  check(r.anim === "pnewdrop", "den nye straffen faller inn");
  check(r.fits, "linja går ikke inn i knappene");
  await p.waitForTimeout(500);
  await give(p, "Ida", 1);
  r = await row(p, "Ida");
  check(r.icons === "💦🚽" && r.sr === ", straff for søl og do-tur", "to straffer: 💦🚽, «søl og do-tur»");
  const stored = await (await fetch(`${DB}/games/strfx/players/b.json`)).json();
  check(stored.pen?.[1] === 2 && stored.pw?.[1] === "💦🚽", "grunnene lagres i runden, så alle mobilene ser dem");
  await ctx.close();
  ({ p, ctx } = await open("strfx"));
  r = await row(p, "Ida");
  check(r.icons === "💦🚽", "en annen mobil ser de samme grunnene");
  await p.locator(".refrow", { hasText: "Ida" }).locator(`button.rt[aria-label*="traff"]`).first().click(); await p.waitForTimeout(400);
  await p.click("#penundo"); await p.waitForTimeout(600);
  r = await row(p, "Ida");
  check(r.icons === "💦" && /^5 · Dobbel bogey/.test(r.line), "angre én straff tar bort den siste (do-turen)");
  await ctx.close();
  await seed("strfy");
  ({ p, ctx } = await open("strfy", true));
  await give(p, "Ida", 4);
  r = await row(p, "Ida");
  check(r.icons === "🙊" && r.anim === "none", "redusert bevegelse: ikonet står stille");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
