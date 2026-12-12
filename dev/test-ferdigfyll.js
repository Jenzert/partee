// «Ferdig med hull»-knappen fylles med gull etter hvor mange som er ført (1 av 4 = 25 %), fyllet glir fram når en ny spiller føres, og står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const gid = rm === "reduce" ? "fyllrm" : "fyllx";
    await put("games/" + gid, { meta: { name: "Fyll", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 600e3, host: "x" },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 2 } },
      players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Siri", tid: "t1", scores: {}, joinedAt: 2 }, p3: { name: "Per", tid: "t1", scores: {}, joinedAt: 3 }, p4: { name: "Ida", tid: "t1", scores: {}, joinedAt: 4 }, p5: { name: "Kari", tid: "t2", scores: {}, joinedAt: 5 } } });
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    const fp = () => p.evaluate(() => { const f = document.getElementById("finish"); return f ? { cls: f.className, fp: getComputedStyle(f).getPropertyValue("--fp").trim(), anim: getComputedStyle(f).animationName, txt: f.textContent } : null; });
    let r = await fp(); check(r && /prog/.test(r.cls) && r.fp === "25%", `${rm}: 1 av 4 ført gir 25 % gull i knappen (${r?.fp}, «${r?.txt}»)`);
    await p.locator("[data-rs=p2][data-d='1']").click(); await wait(120);
    r = await fp();
    if (rm === "reduce") check(r && r.anim === "none" && r.fp === "50%", "redusert bevegelse: fyllet hopper rett til 50 % uten animasjon");
    else { check(r && r.anim === "fpfill", "en ny spiller ført: fyllet glir fram (" + r?.anim + ")"); await wait(900); r = await fp(); check(r && r.fp === "50%", "etterpå står fyllet på 50 % (" + r?.fp + ")"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
