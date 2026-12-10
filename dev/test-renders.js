// Counts full redraws: one per tap, none while idle, and none 1.5 s after our own save comes back (v422 fixed a second redraw there).
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const b = await chromium.launch();
  await fetch(`${DB}/games/refx.json`, { method: "PUT", body: require("fs").readFileSync(__dirname + "/refx.json", "utf8") });
  for (const [gid, tab, sel] of [["livexx", "team", ".stepper button:last-child"], ["refx", "ref", "[data-rs][data-d='1']"]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.dev", '"hostdev1"'); }, gid);
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1500);
    await p.click(`[data-tab="${tab}"]`).catch(() => {}); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__n = 0; const o = window.rerender; window.rerender = function () { window.__n++; return o.apply(this, arguments); }; });
    const take = () => p.evaluate(() => { const n = window.__n; window.__n = 0; return n; });
    await p.waitForTimeout(5000); const idle = await take();
    check(idle === 0, `${gid}: ingen omtegning når ingenting skjer (${idle})`);
    for (let k = 0; k < 3; k++) { await p.locator(sel).first().click(); await p.waitForTimeout(700); }
    await p.waitForTimeout(3000); const taps = await take();
    check(taps === 3, `${gid}: tre trykk gir tre omtegninger, ikke flere (${taps})`);
    check(!errs.length, `${gid}: ingen sidefeil${errs.length ? " (" + errs[0] + ")" : ""}`);
    await ctx.close();
  }
  await b.close();
})();
