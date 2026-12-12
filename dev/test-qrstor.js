// Koden, QR-en og nedtellingen med stor tekst og VoiceOver: QR-en har et navn, knappene bryter pent, og «TEE OFF!» og første hull får plass på en liten skjerm.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Kafé Bacchus og Vinbaren på Hjørnet", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/qrstor", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1 } }, players: { p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 } } });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.qrstor", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-qrstor"); await wait(2000);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(200);
    if (!(await p.locator(".ticket .qr").count())) { await p.click("#qrbtn"); await wait(400); }
    const r = await p.evaluate(() => { const t = document.querySelector(".ticket"), tb = t.getBoundingClientRect(), q = t.querySelector(".qr"), qb = q.getBoundingClientRect();
      const btns = [...t.querySelectorAll(".ticketrow button")].map(x => { const rg = document.createRange(); rg.selectNodeContents(x); const tr = rg.getBoundingClientRect(), bb = x.getBoundingClientRect(); return { l: tr.left >= bb.left - 1, r: tr.right <= bb.right + 1, h: bb.height }; });
      return { qrIn: qb.left >= tb.left && qb.right <= tb.right, btnOk: btns.every(x => x.l && x.r && x.h >= 44), sw: document.documentElement.scrollWidth }; });
    check(r.qrIn, `${z} %: QR-koden står inne i billetten`);
    check(r.btnOk, `${z} %: «Del lenken» og «Skjul QR» har teksten inne i knappen`);
    check(r.sw <= 320, `${z} %: ingen sidelengs rulling`);
    if (z === 100) { const snap = await p.locator(".ticket").ariaSnapshot();
      check(/img "QR-kode[^"]*"/.test(snap), "QR-koden leses som et bilde med navn");
      check(await p.evaluate(() => document.querySelector("#qrbtn").getAttribute("aria-expanded")) === "true", "«Skjul QR» sier at QR-en er vist"); }
    // nedtellingen
    await p.evaluate(() => countdown()); await wait(150); await p.locator(".countdown").click({ force: true }); await wait(500);
    const c = await p.evaluate(() => { const cd = document.querySelector(".countdown"), go = cd.querySelector("span.go"), f = cd.querySelector(".cdfirst"), g = go.getBoundingClientRect(), fb = f?.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(go); const tr = rg.getBoundingClientRect();
      return { goIn: g.left >= 0 && g.right <= innerWidth && tr.right <= g.right + 1, firstIn: !!fb && fb.bottom <= innerHeight && fb.top >= 0, label: cd.getAttribute("aria-label") || "", txt: cd.innerText.replace(/\s+/g, " "), scroll: cd.scrollHeight <= cd.clientHeight + 1 || getComputedStyle(cd).overflowY === "auto" }; });
    check(c.goIn, `${z} %: «TEE OFF!» står inne på skjermen`);
    check(c.firstIn && c.scroll, `${z} %: første hull er synlig på en 568 px høy skjerm`);
    if (z === 100) { const snap = await p.locator(".countdown").ariaSnapshot(); check(/TEE OFF/.test(snap) && /Første hull Kafé/.test(snap), "VoiceOver leser «TEE OFF!» og første hull"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
