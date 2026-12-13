// The «Fortsett» bar on the home screen (v548): «Hull 3 av 5 · dere leder», a strip of the holes with the current one lit; the place is learned from the round itself.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  await fetch(`${DB}/games/forsx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Lørdagsgolf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 2 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 3 }, t3: { name: "Par-tyene", emoji: "🐙", joinedAt: 3, hole: 2 } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 4, 1: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 2, 1: 3, 2: 3 }, joinedAt: 3 }, d: { name: "Kari", tid: "t3", team: "Par-tyene", scores: { 0: 5, 1: 4 }, joinedAt: 4 } } }) });
  const b = await chromium.launch(), errs = [];
  const ctxFor = async (reduce, seed) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(s => { if (sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team.forsx", JSON.stringify("t1")); if (s) localStorage.setItem("pubgolf.mine", JSON.stringify(s)); }, seed || null);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); return { p, ctx };
  };
  const bar = p => p.evaluate(() => { const r = document.querySelector(".resume"); if (!r) return null; const t = r.querySelector(".rstrack"); return { small: r.querySelector("small").textContent, n: t ? t.children.length : 0, on: t ? t.querySelectorAll(".on").length : 0, now: t ? [...t.children].findIndex(i => i.classList.contains("now")) : -1, hid: t?.getAttribute("aria-hidden"), anim: t?.querySelector(".now") ? getComputedStyle(t.querySelector(".now")).animationName : "", cut: (s => s.scrollWidth > s.clientWidth + 1)(r.querySelector("small")) }; });
  // 1. Open the round (team is 2nd of 3 after hole 2), then go home: the bar has learned the place.
  let { p, ctx } = await ctxFor(false);
  await p.goto("http://localhost:8080/#g-forsx"); await p.waitForTimeout(1600);
  await p.goto("http://localhost:8080/"); await p.waitForTimeout(1500);
  let r = await bar(p);
  check(r && r.small === "Hull 3 av 5 · nr. 2 av 3", "etter at runden er åpnet: «" + r?.small + "»");
  check(r && r.n === 5 && r.on === 2 && r.now === 2 && r.hid === "true", "stripen har fem hull, to spilt og hull 3 tent");
  check(r && /clmfill/.test(r.anim) && /rsnow/.test(r.anim), "stripen fylles og hullet dere er på gløder");
  await ctx.close();
  // 2. Seeded states: leading, shared lead, unknown place (older phones), finished.
  const base = { id: "forsx", name: "Lørdagsgolf", n: 5, createdAt: now - 3600e3, mode: "teams", st: "live" };
  for (const [extra, want, label] of [[{ hole: 4, lp: 1, lof: 3 }, "Hull 4 av 5 · dere leder", "leder"], [{ hole: 2, lp: 1, lof: 2, ltie: 1 }, "Hull 2 av 5 · delt ledelse", "delt ledelse"], [{ hole: 2 }, "Hull 2 av 5", "uten kjent plass"], [{ hole: "mål" }, "Dere er i mål", "i mål"]]) {
    ({ p, ctx } = await ctxFor(false, [{ ...base, ...extra }]));
    await fetch(`${DB}/games/forsx/meta/status.json`, { method: "PUT", body: '"live"' });
    await p.route("**/games/forsx**", r => r.abort()).catch(() => {});
    await p.goto("http://localhost:8080/"); await p.waitForTimeout(900);
    r = await bar(p);
    check(r && r.small === want && !r.cut, `${label}: «${r?.small}», ikke kuttet`);
    if (extra.hole === "mål") check(r && r.n === 0, "i mål: ingen stripe");
    await ctx.close();
  }
  ({ p, ctx } = await ctxFor(true, [{ ...base, hole: 3, lp: 2, lof: 3 }]));
  await p.goto("http://localhost:8080/"); await p.waitForTimeout(900);
  r = await bar(p);
  check(r && r.anim === "none", "redusert bevegelse: stripen står stille");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
