// «Ny runde» step 1 (v550): under the hole counter, what the number means for the evening; it follows + and −, is announced, and only slides with motion on.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (vw, reduce) => {
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => localStorage.setItem("pubgolf.age18", "true"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/"); await p.waitForTimeout(1000); await p.click("#new"); await p.waitForTimeout(900);
    return { p, ctx };
  };
  const est = p => p.evaluate(() => { const e = document.getElementById("cntest"); return e ? { t: e.textContent, anim: getComputedStyle(e).animationName, lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || 16)), live: document.querySelector("[aria-live]")?.textContent || "" } : null; });
  let { p, ctx } = await open(375);
  let e = await est(p);
  check(e && e.t === "En god kveld · ca. 3 timer, rundt 20 min per bar", "9 hull: «" + e?.t + "»");
  check(e && e.anim === "none", "ingen animasjon før noe endres");
  for (let k = 0; k < 3; k++) { await p.click("#cplus"); await p.waitForTimeout(120); }
  e = await est(p);
  check(e && e.t === "En lang kveld · ca. 4 timer, rundt 20 min per bar", "12 hull: «" + e?.t + "»");
  check(e && e.anim === "cntestin", "teksten glir inn når tallet endres");
  check(e && /12 hull\. En lang kveld/.test(await p.evaluate(() => [...document.querySelectorAll("[aria-live]")].map(x => x.textContent).join(" "))), "skjermleser hører antall og lengde");
  for (let k = 0; k < 9; k++) { await p.click("#cminus").catch(() => {}); await p.waitForTimeout(80); }
  e = await est(p);
  check(e && e.t === "En kort runde · ca. 1 time, rundt 20 min per bar", "3 hull: «ca. 1 time» (entall)");
  for (let k = 0; k < 15; k++) { await p.click("#cplus").catch(() => {}); await p.waitForTimeout(60); }
  e = await est(p);
  check(e && e.t === "Hele natta · ca. 6 timer, rundt 20 min per bar", "18 hull: «Hele natta · ca. 6 timer»");
  await ctx.close();
  ({ p, ctx } = await open(320, true));
  await p.click("#cplus"); await p.waitForTimeout(150);
  e = await est(p);
  check(e && e.anim === "none" && /ca\. 3½ timer/.test(e.t), "redusert bevegelse: ingen glid, «ca. 3½ timer» for 10 hull");
  const fit = await p.evaluate(() => { const e = document.getElementById("cntest").getBoundingClientRect(); return e.left >= 0 && e.right <= innerWidth; });
  check(fit, "320 px: teksten holder seg innenfor skjermen");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
