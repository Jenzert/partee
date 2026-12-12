// Gåkortet sier hvem som skal til samme bar: «X skal også dit», «X er allerede der», eller «Dere er først ute hit». Ansiktene er pynt for skjermleser, og vippingen står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const seed = (gid, h2, sc2, h3 = h2, solo = false) => put("games/" + gid, { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
    teams: solo ? { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 } } : { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: h2, joinedAt: 2 }, t3: { name: "Birdiebrødrene", emoji: "🐦", hole: h3, joinedAt: 3 } },
    players: Object.assign({ p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 } }, solo ? {} : { p2: { name: "Kari", tid: "t2", scores: { 0: 2, ...sc2 }, joinedAt: 2 }, p3: { name: "Per", tid: "t3", scores: { 0: 2 }, joinedAt: 3 } }) });
  const cases = [["folway", 1, {}, 1, false, /Skumtoppene og Birdiebrødrene skal også dit/, "way"], ["folthr", 1, { 1: 2 }, 0, false, /^Skumtoppene er allerede der$/, "there"], ["folfst", 0, {}, 0, false, /^Dere er først ute hit$/, "first"], ["folsol", 0, {}, 0, true, null, ""], ["folahd", 2, {}, 2, false, null, ""]];
  const b = await chromium.launch(), errs = [];
  for (const [gid, h2, sc2, h3, solo, re, cls] of cases) for (const rm of ["no-preference", "reduce"]) {
    await seed(gid, h2, sc2, h3, solo);
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1600);
    const r = await p.evaluate(() => { const w = document.querySelector(".walkcard"), c = w?.querySelector(".wkco"); return { walk: !!w, co: c ? c.querySelector("span:last-child").textContent : null, cls: c?.className || "", anim: c ? getComputedStyle(c.querySelector(".wcf i")).animationName : "",
      inside: c ? c.getBoundingClientRect().right <= w.getBoundingClientRect().right + 1 : true, sw: document.documentElement.scrollWidth }; });
    const tag = `${gid} (${rm === "reduce" ? "rolig" : "bevegelse"})`;
    check(r.walk, `${tag}: gåkortet vises`);
    if (re) check(re.test(r.co || "") && r.cls.includes(cls), `${tag}: linja sier «${r.co}»`);
    else check(r.co === null, `${tag}: ingen linje ${solo ? "når laget er alene" : "når de andre er lenger fremme"}`);
    if (cls === "there" || cls === "first") check(rm === "reduce" ? r.anim === "none" : r.anim === "wcbob", `${tag}: ansiktene ${rm === "reduce" ? "står stille" : "vipper"}`);
    check(r.inside && r.sw <= 375, `${tag}: linja holder seg inne i kortet`);
    if (rm === "reduce" && re) { const snap = await p.locator(".walkcard").ariaSnapshot(); check(!/🦊|🐦|🥇/.test(snap) && re.source.replace(/[\^$]/g, "").split(" ")[0] && /(skal også dit|er allerede der|først ute hit)/.test(snap), `${tag}: skjermleser får setningen uten ansiktene`); }
    await ctx.close();
  }
  // Stor tekst på smal skjerm
  await seed("folway", 1, {}, 1);
  for (const z of [150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.folway", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-folway"); await wait(1600);
    const r = await p.evaluate(() => { const w = document.querySelector(".walkcard").getBoundingClientRect(), k = [...document.querySelectorAll(".wkco, .wkco *")].map(e => e.getBoundingClientRect()); return { ok: k.every(x => x.left >= w.left - 1 && x.right <= w.right + 1), sw: document.documentElement.scrollWidth }; });
    check(r.ok && r.sw <= 320, `320 px, ${z} %: linja og ansiktene holder seg inne`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
