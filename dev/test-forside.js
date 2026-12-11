// En ny App Store-bruker ser forsiden første gang (etter alderssjekken): hva Partee er, og begge veiene inn
// («Bli med» med kode og «Start en ny runde»), uten å rulle, på iPhone SE (375×667), 360×740 og iPhone 16 Pro Max (440×956).
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [W, H] of [[375, 667], [360, 740], [440, 956]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/"); await wait(1800);
    const r = await p.evaluate(() => {
      const vis = el => { if (!el) return false; const b = el.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.width > 0; };
      const hero = document.querySelector("main").innerText;
      const join = document.querySelector("main input"), joinBtn = [...document.querySelectorAll("main button")].find(x => /Bli med/.test(x.innerText));
      const start = document.querySelector("#new"), cta = document.querySelector(".ctabar")?.getBoundingClientRect();
      return { what: /Pubgolf/.test(hero) && /bar er ett hull/.test(hero), join: vis(join) && vis(joinBtn) && (!cta || joinBtn.getBoundingClientRect().bottom <= cta.top + 14), start: vis(start), over: document.documentElement.scrollWidth > innerWidth };
    });
    ok(r.what, `${W}×${H}: sier hva Partee er (pubgolf, én bar er ett hull)`);
    ok(r.join && r.start, `${W}×${H}: «Bli med» og «Start en ny runde» synes uten å rulle`);
    ok(!r.over, `${W}×${H}: ingenting renner over`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
