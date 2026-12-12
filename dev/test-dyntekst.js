// iOS-appen følger «Større tekst» (Dynamic Type): standard (17 px) gir samme størrelse som før, større tekst skalerer appen opp, maks det doble,
// og i nettleseren skjer ingenting.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => { const b = await chromium.launch(), errs = [];
  const run = async (native, body) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(([native, body]) => {
      localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true");
      if (native) window.Capacitor = { isNativePlatform: () => true, Plugins: {} };
      if (body) { const sup = CSS.supports.bind(CSS); CSS.supports = (a, v) => (a === "font" && v === "-apple-system-body") || sup(a, v);
        const mo = new MutationObserver(() => { if (!document.head) return; mo.disconnect(); const s = document.createElement("style"); s.textContent = `.dtprobe{font-size:${body}px!important}`; document.head.appendChild(s); }); mo.observe(document, { childList: true, subtree: true }); }
    }, [native, body]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1000);
    const r = await p.evaluate(() => ({ root: parseFloat(getComputedStyle(document.documentElement).fontSize), big: document.documentElement.classList.contains("dtbig"), sw: document.documentElement.scrollWidth }));
    await ctx.close(); return r;
  };
  let r = await run(true, 17); check(Math.abs(r.root - 16) < .1 && !r.big, `appen, standard tekst: samme størrelse som før (${r.root}px)`);
  r = await run(true, 23); check(Math.abs(r.root - 16 * 23 / 17) < .3 && r.big && r.sw <= 375, `appen, større tekst (23 px): appen skalerer opp (${r.root}px)`);
  r = await run(true, 53); check(Math.abs(r.root - 32) < .3, `appen, største tilgjengelighetstekst: maks det doble (${r.root}px)`);
  r = await run(true, 14); check(Math.abs(r.root - 16) < .1, `appen, mindre tekst: aldri mindre enn vanlig (${r.root}px)`);
  r = await run(false, 23); check(Math.abs(r.root - 16) < .1 && !r.big, `nettleseren: ingen endring (${r.root}px)`);
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
