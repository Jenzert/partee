// 18+-sjekken i appen på en liten iPhone (320×568) med stor tekst: kortet kan rulles, begge knappene kan nås, og med vanlig tekst står kortet midt på skjermen som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => { const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, Plugins: {} }; });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    if (z === 100) { const c = await p.evaluate(() => { const r = document.querySelector(".agecard").getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
      check(Math.abs(c.top - (568 - c.bottom)) < 30, `vanlig tekst: kortet står midt på skjermen (${Math.round(c.top)} / ${Math.round(568 - c.bottom)})`); }
    await p.evaluate(() => document.querySelector("#ageno").scrollIntoView({ block: "end" })); await wait(200);
    const r = await p.evaluate(() => { const n = document.querySelector("#ageno").getBoundingClientRect(), h = document.querySelector(".agecard h2").getBoundingClientRect(); return { nb: n.bottom, nt: n.top, sw: document.documentElement.scrollWidth }; });
    check(r.nt >= 0 && r.nb <= 568, `${z} %: «Jeg er under 18» kan nås (${Math.round(r.nt)}–${Math.round(r.nb)})`);
    await p.evaluate(() => document.querySelector(".agecard h2").scrollIntoView({ block: "start" })); await wait(200);
    const top = await p.evaluate(() => document.querySelector(".agecard h2").getBoundingClientRect().top);
    check(top >= -1, `${z} %: overskriften kan rulles fram igjen (${Math.round(top)})`);
    await p.locator("#age18").scrollIntoViewIfNeeded(); await p.click("#age18"); await wait(600);
    check(!(await p.$("#agegate:not(.out)")), `${z} %: «Jeg er over 18 år» lukker sjekken`);
    check(r.sw <= 320, `${z} %: ingen sidelengs rulling`);
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
