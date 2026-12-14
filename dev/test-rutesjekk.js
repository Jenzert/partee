// v585: step 3 of the setup shows the route once more (bars in order, how far, how many with outdoor seating) with «Endre ruta» back to step 2.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const [rm, vw] of [["no-preference", 375], ["reduce", 320]]) {
    const t = `${vw} px${rm === "reduce" ? ", rolig" : ""}`;
    const ctx = await b.newContext({ viewport: { width: vw, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(800);
    await p.evaluate(() => { draft.holes = withChallenges(["Tilt", "Bar Boca", "Den lange puben med et veldig langt navn", "Lorry"].map((name, i) => ({ name, drink: "Pils", par: 3, lat: 59.91 + i * .002, lon: 10.75 + i * .002, ...(i % 2 ? { ute: true } : {}) }))); draft.step = 3; rerender(); });
    await wait(1200);
    const r = await p.evaluate(() => { const s = document.querySelector(".recap3"); if (!s) return null; const lis = [...s.querySelectorAll(".rcbars li")];
      return { names: lis.map(l => l.querySelector("span").textContent), suns: lis.map(l => !!l.querySelector("i")), facts: s.querySelector(".rcfacts").textContent.trim(), inside: lis.every(l => { const q = l.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth; }), sw: document.documentElement.scrollWidth, anim: getComputedStyle(lis[0]).animationName, cta: document.getElementById("start")?.textContent || "" }; });
    check(r && r.names.join("|") === "Tilt|Bar Boca|Den lange puben med et veldig langt navn|Lorry|Mål", `${t}: steg 3 viser barene i rekkefølge og målet til slutt`);
    check(r && r.suns.join() === "false,true,false,true,false", `${t}: barer med uteservering har ☀️`);
    check(r && /^4 barer · ca\. [\d,]+ (m|km) å gå · ☀️ 2 med uteservering$/.test(r.facts), `${t}: fakta under («${r?.facts}»)`);
    check(r && r.inside && r.sw <= vw, `${t}: alt holder seg inne, også det lange navnet`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.anim === "rcin"), `${t}: barene ${rm === "reduce" ? "står rett der" : "glir inn en etter en"}`);
    await p.click("#recapedit"); await wait(700);
    const back = await p.evaluate(() => ({ step: draft.step, holes: draft.holes.length, top: scrollY }));
    check(back.step === 2 && back.holes === 4 && back.top < 5, `${t}: «Endre ruta» tar deg tilbake til ruta med barene i behold`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
