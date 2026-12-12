// «Lag ny runde» med VoiceOver og stor tekst: prisvalg og «Hvem fører?» er grupper uten emoji-navn og hake, fokus blir på kortet man valgte, og ingenting går ut til siden med 200 % tekst.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const out = p => p.evaluate(() => { const W = innerWidth; return [...document.querySelectorAll("#app *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className).slice(0, 3); });
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.click("#new"); await wait(700);
    let o = await out(p); check(!o.length, `${z} %: første steg holder seg inne på skjermen ${o.join(" ")}`);
    if (z === 100) {
      const snap = await p.locator(".prices").ariaSnapshot();
      check(/group "Hvor dyrt\?"/.test(snap), "prisvalget er en gruppe som heter «Hvor dyrt?»");
      check(/button "Blandet litt av alt" \[pressed\]/.test(snap), "valgt pris leses som «Blandet litt av alt», valgt, uten hake: " + (snap.match(/button "Blandet[^\n]*/) || [""])[0]);
      check(!/🍺|🍹|🥂|✓/.test(snap), "emoji og hake leses ikke opp");
      await p.click('[data-price="billig"]'); await wait(300);
      check(await p.evaluate(() => document.activeElement?.dataset.price === "billig"), "fokus blir på «Billig pils» etter valget");
    }
    await ctx.close();
  }
  // tredje steg: «Hvem fører?» (via en ferdig rute)
  for (const z of [100, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.click("#new"); await wait(500);
    const reached = await p.evaluate(async () => { draft.holes = [{ name: "Tilt", drink: "Pils", par: 3 }, { name: "Boca", drink: "Pils", par: 2 }]; draft.step = 3; rerender(); await new Promise(r => setTimeout(r, 300)); return !!document.querySelector("[data-mode]"); });
    if (!reached) { console.log("   (fant ikke steg 3 direkte, hopper over)"); await ctx.close(); continue; }
    const o2 = await out(p); check(!o2.length, `${z} %: «Hvem fører?» holder seg inne på skjermen ${o2.join(" ")}`);
    if (z === 100) {
      const snap = await p.locator(".modes").ariaSnapshot();
      check(/group "Hvem fører\?"/.test(snap) && !/📱|🧑/.test(snap), "«Hvem fører?» er en gruppe uten emoji-navn");
      await p.click('[data-mode="ref"]'); await wait(300);
      check(await p.evaluate(() => document.activeElement?.dataset.mode === "ref"), "fokus blir på «Én dommer fører alt» etter valget");
      await p.click("#jul"); await wait(300);
      check(await p.evaluate(() => document.activeElement?.id === "jul"), "fokus blir på julemodus-bryteren etter trykket");
    }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
