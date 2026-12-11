// Opened from a link in Instagram/Messenger: no navigator.share, clipboard refused, and localStorage blocked or empty.
// Nothing may crash, the code link works, and a new team can always join the round.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 Instagram 312.0.0.0";
(async () => {
  const b = await chromium.launch();
  for (const mode of ["blokkert", "tom"]) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(mode => {
      if (mode === "blokkert") { const no = () => { throw new DOMException("Access is denied", "SecurityError"); }; Object.defineProperty(window, "localStorage", { get: no }); Object.defineProperty(window, "sessionStorage", { get: no }); }
      Object.defineProperty(navigator, "share", { value: undefined }); Object.defineProperty(navigator, "canShare", { value: undefined });
      try { Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) } }); } catch {}
      document.execCommand = () => false;
    }, mode);
    const errs = []; const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(SITE + "#g-LIVEXX"); await wait(1600);
    const txt = await p.innerText("#app").catch(() => "");
    check(/Fredagsgolf|Bogeybanden|Lag/i.test(txt), `${mode} lagring: lenken med koden åpner runden`);
    // Join as a new team.
    const nameIn = p.locator("#in-tname");
    if (!(await nameIn.count())) { const j = p.locator("text=Bli med som lag").first(); if (await j.count()) { await j.click(); await wait(700); } }
    if (await nameIn.count()) {
      await nameIn.fill("Innebygd " + mode); await p.fill("#in-pn", "Mia"); await p.click("#addpn"); await p.click("#joinform button[type=submit]"); await wait(1500);
      const teams = await (await fetch(`${DB}/games/livexx/teams.json`)).json();
      check(Object.values(teams || {}).some(t => t.name === "Innebygd " + mode), `${mode} lagring: nytt lag kan bli med`);
      check(!!(await p.$("[data-tab]")), `${mode} lagring: laget kommer inn i runden etterpå`);
    } else check(false, `${mode} lagring: fant skjemaet for å bli med`);
    // Share the link and show the QR without share/clipboard.
    await p.click('[data-tab="teams"]').catch(() => {}); await wait(700);
    if (await p.$("#sharebtn")) { await p.click("#sharebtn"); await wait(900); const t = (await p.textContent("#toast").catch(() => "")) || ""; const sheet = !!(await p.$("#sheetbg"));
      const inv = await p.inputValue(".invtext").catch(() => "");
      check(sheet && /LIVEXX/.test(inv) && /#g-/.test(inv), `${mode} lagring: «Del lenken» viser invitasjonen med lenke og kode til å kopiere for hånd (v467)`); await p.keyboard.press("Escape"); await wait(400); }
    if (await p.$("#qrbtn")) { await p.click("#qrbtn"); await wait(900); check(!!(await p.$("canvas, svg.qr, .qr svg, .qr img, img[alt*=QR]")), `${mode} lagring: QR-koden vises`); }
    check(!errs.length, `${mode} lagring: ingen sidefeil ` + errs.slice(0, 2).join(" | "));
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
