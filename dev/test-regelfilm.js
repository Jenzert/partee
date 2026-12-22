// Regelfilmen: knappen står øverst i reglene (på forsiden og i arket under runden), åpner filmen i fullskjerm, og «Lukk» og Escape tar den bort igjen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const [W, H] of [[375, 667], [440, 956]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/"); await wait(1500);
    await p.evaluate(() => { const d = document.querySelector("details.sheet"); d.open = true; d.scrollIntoView(); }); await wait(300);
    const home = await p.evaluate(() => { const bt = document.querySelector("details.sheet [data-rfilm]"), img = bt?.querySelector("img"); return { btn: !!bt, img: img?.complete && img.naturalWidth > 0, over: document.documentElement.scrollWidth > innerWidth }; });
    ok(home.btn && home.img, `${W}×${H}: «Se reglene som film» med bilde står i reglene på forsiden`);
    ok(!home.over, `${W}×${H}: ingenting renner over`);
    if (W === 375) await p.locator("details.sheet").screenshot({ path: "/tmp/regelfilm-forside.png" });
    await p.evaluate(() => rulesSheet()); await wait(400);
    const inSheet = await p.evaluate(() => { const bt = document.querySelector(".bsheet [data-rfilm]"); const r = bt?.getBoundingClientRect(); return !!bt && r.top >= 0 && r.bottom <= innerHeight; });
    ok(inSheet, `${W}×${H}: knappen synes øverst i regelarket uten å rulle`);
    if (W === 375) await p.locator(".bsheet").screenshot({ path: "/tmp/regelfilm-ark.png" });
    await p.click(".bsheet [data-rfilm]"); await wait(1200);
    const pl = await p.evaluate(() => { const o = document.querySelector(".rfplayer"), v = o?.querySelector("video"), r = v?.getBoundingClientRect();
      return { open: !!o, src: v?.currentSrc || v?.src || "", full: r && r.height >= innerHeight - 1, ratio: v && v.videoWidth ? v.videoWidth / v.videoHeight : null, close: document.activeElement?.className }; });
    ok(pl.open && /regler\.mp4$/.test(pl.src), `${W}×${H}: filmen åpner i fullskjerm (${pl.src.split("/").pop()})`);
    ok(pl.full, `${W}×${H}: filmen fyller høyden`);
    if (W === 375) await p.screenshot({ path: "/tmp/regelfilm-spiller.png" });
    await p.keyboard.press("Escape"); await wait(200);
    ok(!(await p.$(".rfplayer")) && !!(await p.$(".bsheet")), `${W}×${H}: Escape lukker filmen, regelarket står igjen`);
    await p.click(".bsheet [data-rfilm]"); await wait(400); await p.click(".rfclose"); await wait(200);
    ok(!(await p.$(".rfplayer")), `${W}×${H}: «Lukk» lukker filmen`);
    await ctx.close();
  }
  // Inside claude.ai the file is not served, so the button is left out there.
  const s = require("fs").readFileSync(__dirname + "/../src/3-views.js", "utf8");
  ok(/RULES_FILM = IN_CLAUDE \? ""/.test(s), "knappen er borte inne i claude.ai");
  ok(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
