// Scorekortet fra tavla med VoiceOver og stor tekst (320×568): hvert hull leses som én setning, tallene leses som en setning uten emoji, og ingenting kuttes med «…».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils 0,5", par, challenge: { type: "bar", text: "Skål." } }));
  await put("games/skort", { meta: { name: "Kort", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 2, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ingrid-Marie", tid: "t1", scores: { 0: 3, 1: 1 }, ch: { 1: true }, pen: { 0: 1 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.skort", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-skort"); await wait(1500);
    if (z === 100) { const snap = await p.locator(".cheers").first().ariaSnapshot().catch(() => ""); check(/button "Skål til alle!"/.test(snap), "«Rop til de andre»-knappene leses uten emoji-navn"); }
    await p.click('[data-tab="board"]'); await wait(700); await p.locator('[data-pl="p1"]').first().click(); await wait(800);
    const r = await p.evaluate(() => { const s = document.querySelector(".bsheet"), W = innerWidth;
      const cut = [...s.querySelectorAll("*")].filter(e => !e.closest(".sr-only") && e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map(e => e.textContent.trim().slice(0, 20));
      const st = [...s.querySelectorAll(".pstats span")].filter(x => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().bottom > s.querySelector(".pstats").getBoundingClientRect().bottom + 1).length;
      const out = [...s.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).length;
      return { cut, st, out }; });
    check(!r.cut.length, `${z} %: ingenting i scorekortet kuttes ${r.cut.join(" | ")}`);
    check(!r.st, `${z} %: alle fem tallene med etikett får plass`);
    check(!r.out, `${z} %: ingenting går ut til siden`);
    if (z === 100) { const snap = await p.locator(".bsheet").ariaSnapshot();
      check(/Hull 1, Schouskjelleren Mikrobryggeri, Pils 0,5, par 3: 3 slurker, bogey, 1 straffeslag, teller 4\./.test(snap), "hull 1 leses som én setning med straffeslag");
      check(/Hull 2, Boca, Pils 0,5, par 2: 1 slurk, hole in one, utfordringen klart, teller 0\./.test(snap), "hull 2 leses som én setning med hole in one og utfordring");
      check(/Hull 3, Sara, Pils 0,5, par 2: ikke spilt\./.test(snap), "uspilt hull sier «ikke spilt»");
      check(/(−|-)1 mot par, 4 slurker, 1 birdie, 1 utfordring klart, 1 straffeslag\./.test(snap), "tallene leses som en setning: " + (snap.match(/paragraph: [^\n]*slurker[^\n]*/) || [""])[0]);
      check(!/🐸|🐦|★|⚑/.test(snap), "VoiceOver leser ingen emoji eller symboler i scorekortet"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
