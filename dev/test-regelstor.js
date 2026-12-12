// Regel-arket på en liten iPhone (320×568) med 100–200 % tekst: arket kan rulles helt ned til «Lukk», ikonene står inne i boksene sine, og ingenting går ut over kanten.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => { const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => localStorage.setItem("pubgolf.tip", "true"));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(900);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` });
    await p.evaluate(() => rulesSheet()); await wait(700);
    const r = await p.evaluate(() => {
      // An emoji in a ::before box: compare the box with the emoji's font size.
      const li = [...document.querySelectorAll(".bsheet .rules li")].map(l => { const cs = getComputedStyle(l, "::before"); return parseFloat(cs.fontSize) <= parseFloat(cs.width) - 6; });
      const ae = document.querySelector(".bsheet .aemo"), acs = getComputedStyle(ae);
      return { li: li.length && li.every(Boolean), aemo: parseFloat(acs.fontSize) <= ae.getBoundingClientRect().width - 8, sw: document.documentElement.scrollWidth, liFs: getComputedStyle(document.querySelector(".bsheet .rules li"), "::before").width };
    });
    check(r.li, `${z} %: regel-ikonene står inne i boksene sine (${r.liFs})`);
    check(r.aemo, `${z} %: 📜-ikonet står inne i boksen sin`);
    check(r.sw <= 320, `${z} %: ingen sidelengs rulling`);
    await p.evaluate(() => { document.querySelector(".bsheet").scrollTop = 1e6; }); await wait(300);
    const c = await p.evaluate(() => { const b = document.querySelector("#sheetclose").getBoundingClientRect(); return [b.top, b.bottom]; });
    check(c[0] >= 0 && c[1] <= 568, `${z} %: «Lukk» kan nås nederst i arket`);
    await p.click("#sheetclose"); await wait(500);
    check(!(await p.$(".bsheet")), `${z} %: «Lukk» lukker arket`);
    if (z === 100) check(r.liFs === "30px", "med vanlig tekst er ikonboksene like store som før");
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
